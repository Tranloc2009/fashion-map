import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import {
  MAGIC_UI_COMPONENTS,
  MAGIC_UI_SHOWCASE_PATH,
  PRO_REFERENCE_INSPIRATION,
  isDevShowcaseEnabled,
} from "./magicUiShowcase"

const APPROVED_SLUGS = [
  "bento-grid",
  "magic-card",
  "text-animate",
  "blur-fade",
  "dock",
  "animated-list",
  "animated-beam",
  "shimmer-button",
  "rainbow-button",
  "animated-grid-pattern",
]

test("Magic UI inventory contains exactly the 10 approved free components", () => {
  assert.equal(MAGIC_UI_COMPONENTS.length, 10)
  const slugs = MAGIC_UI_COMPONENTS.map((c) => c.slug)
  assert.deepEqual(slugs, APPROVED_SLUGS)
})

test("Every installed Magic UI component source file exists on disk with MIT attribution", () => {
  const repoRoot = process.cwd()
  for (const component of MAGIC_UI_COMPONENTS) {
    assert.equal(component.license, "MIT")
    assert.ok(
      component.sourcePath.startsWith("src/components/magicui/"),
      `Unexpected source path: ${component.sourcePath}`
    )
    const fullPath = path.join(repoRoot, component.sourcePath)
    assert.ok(fs.existsSync(fullPath), `Missing source file: ${fullPath}`)
    const content = fs.readFileSync(fullPath, "utf8")
    assert.ok(
      content.includes("License: MIT"),
      `Missing MIT attribution header in ${component.sourcePath}`
    )
    assert.ok(
      component.adaptations.length > 0,
      `Missing adaptation notes for ${component.slug}`
    )
    assert.ok(
      component.reducedMotionBehavior.length > 10,
      `Missing reduced motion docs for ${component.slug}`
    )
  }
})

test("Existing LOCALFIT core UI Button was not overwritten by shadcn button", () => {
  const repoRoot = process.cwd()
  assert.ok(fs.existsSync(path.join(repoRoot, "src/components/ui/Button.tsx")))
  assert.ok(!fs.existsSync(path.join(repoRoot, "src/components/ui/button.tsx")))
})

test("Dev showcase route is strictly blocked in production mode", () => {
  assert.equal(MAGIC_UI_SHOWCASE_PATH, "/__dev/magic-ui-showcase")
  assert.equal(isDevShowcaseEnabled(false, "production"), false)
  assert.equal(isDevShowcaseEnabled(false, "development"), false)
  assert.equal(isDevShowcaseEnabled(true, "production"), false)
  assert.equal(isDevShowcaseEnabled(true, "development"), true)
  assert.equal(isDevShowcaseEnabled(true), true)
})

test("Pro template references remain reference-only documentation entries", () => {
  assert.equal(PRO_REFERENCE_INSPIRATION.length, 3)
  for (const item of PRO_REFERENCE_INSPIRATION) {
    assert.ok(item.reference.includes("Reference Only"))
  }
})
