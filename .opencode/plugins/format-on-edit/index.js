import { execFile } from "node:child_process"
import path from "node:path"
import { promisify } from "node:util"

const run = promisify(execFile)
const sourceExtensions = new Set([".py", ".ts", ".tsx", ".js", ".jsx"])

function changedPaths(input) {
  if (typeof input.path === "string") return [input.path]
  if (typeof input.filePath === "string") return [input.filePath]

  const patchText = input.patchText ?? input.patch
  if (typeof patchText !== "string") return []

  const paths = []
  for (const line of patchText.split("\n")) {
    const match = line.match(/^\*\*\* (?:Add File|Update File|Move to): (.+)$/)
    if (match) paths.push(match[1].trim())
  }
  return paths
}

export default {
  id: "format-on-edit",
  async setup(ctx) {
    const projectDirectory = ctx.location.directory
    const script = path.join(
      projectDirectory,
      ".opencode",
      "scripts",
      "format-changed.sh",
    )

    await ctx.tool.hook("execute.after", async (event) => {
      if (event.status !== "completed") return
      if (!["edit", "write", "patch"].includes(event.tool)) return

      const input = event.input
      if (input === null || typeof input !== "object") return

      for (const rawPath of changedPaths(input)) {
        if (!sourceExtensions.has(path.extname(rawPath))) continue

        const filePath = path.isAbsolute(rawPath)
          ? rawPath
          : path.resolve(projectDirectory, rawPath)

        try {
          await run("bash", [script, filePath], {
            cwd: projectDirectory,
            timeout: 30_000,
          })
        } catch (error) {
          // Formatting is best effort; never fail the user's edit because of it.
          const message = error instanceof Error ? error.message : String(error)
          console.warn(`[format-on-edit] skipped ${filePath}: ${message}`)
        }
      }
    })
  },
}
