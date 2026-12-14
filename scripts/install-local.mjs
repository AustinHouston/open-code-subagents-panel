import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const packageName = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).name
const configDir = path.join(os.homedir(), ".config", "opencode")
const jsonPath = path.join(configDir, "opencode.json")
const jsoncPath = path.join(configDir, "opencode.jsonc")
const configPath = process.env.OPENCODE_CONFIG ?? (fs.existsSync(jsoncPath) ? jsoncPath : jsonPath)

const parseJsonc = (text) =>
  JSON.parse(
    text
      .replace(/\\"|"(?:\\"|[^"])*"|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g, (match, comment) => (comment ? "" : match))
      .replace(/"(?:\\"|[^"])*"|,(\s*[}\]])/g, (match, tail) => tail ?? match),
  )

let config = {}
if (fs.existsSync(configPath)) {
  const text = fs.readFileSync(configPath, "utf8")
  if (text.trim()) config = parseJsonc(text)
}
if (!config || typeof config !== "object" || Array.isArray(config)) config = {}

const entry = { package: root, options: { reportPlans: true } }
const plugins = Array.isArray(config.plugins) ? config.plugins : []
const existing = plugins.findIndex((plugin) => {
  const value = typeof plugin === "string" ? plugin : plugin?.package
  return value === root || value === packageName || (typeof value === "string" && value.startsWith(`${packageName}@`))
})

if (existing === -1) {
  plugins.push(entry)
} else {
  const current = plugins[existing]
  const options =
    current && typeof current === "object" && current.options && typeof current.options === "object" && !Array.isArray(current.options)
      ? current.options
      : {}
  plugins[existing] = {
    ...(current && typeof current === "object" ? current : {}),
    package: root,
    options: { ...options, reportPlans: true },
  }
}
config.plugins = plugins

const backup = `${configPath}.backup-${new Date().toISOString().replace(/[:.]/g, "-")}`
const existed = fs.existsSync(configPath)
if (existed) fs.copyFileSync(configPath, backup)
fs.mkdirSync(path.dirname(configPath), { recursive: true })
fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`)
console.log(`Installed ${root} into ${configPath}`)
if (existed) console.log(`Backup: ${backup}`)
