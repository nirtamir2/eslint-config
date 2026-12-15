import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";
import { ignores } from "../src/configs/ignores";
import { jsonc } from "../src/configs/jsonc";
import { sortPackageJson } from "../src/configs/sort";
import { stylistic } from "../src/configs/stylistic";
import { vue } from "../src/configs/vue";
import { nirtamir2 } from "../src/factory";
import type { StylisticConfig } from "../src/types";

describe("compatible upstream options", () => {
  it("sorts devEngines and its keys without changing runtime options", async () => {
    const eslint = new ESLint({
      fix: true,
      overrideConfigFile: true,
      overrideConfig: [...(await jsonc()), ...(await sortPackageJson())],
    });
    const runtime = { name: "node", version: ">=22" };
    const [result] = await eslint.lintText(
      JSON.stringify({
        scripts: {},
        devEngines: { packageManager: {}, runtime, libc: {}, os: {}, cpu: {} },
        engines: {},
      }),
      { filePath: "package.json" },
    );

    expect(result.messages).toEqual([]);
    const manifest = JSON.parse(result.output ?? "{}");
    expect(Object.keys(manifest)).toEqual(["engines", "devEngines", "scripts"]);
    expect(Object.keys(manifest.devEngines)).toEqual([
      "cpu",
      "os",
      "libc",
      "runtime",
      "packageManager",
    ]);
    expect(manifest.devEngines.runtime).toEqual(runtime);
  });

  it("keeps Perfectionist opt-in while allowing rule overrides", async () => {
    const defaultConfigs = await nirtamir2();
    expect(
      defaultConfigs.some(
        (config) => config.name === "antfu/perfectionist/setup",
      ),
    ).toBe(false);

    const options = {
      perfectionist: {
        overrides: {
          "perfectionist/sort-imports": "off",
        },
      },
    } satisfies NonNullable<Parameters<typeof nirtamir2>[0]>;
    const configured = await nirtamir2(options);
    const perfectionistConfig = configured.find(
      (config) => config.name === "antfu/perfectionist/setup",
    );

    expect(perfectionistConfig?.rules?.["perfectionist/sort-imports"]).toBe(
      "off",
    );
  });

  it("passes braceStyle through Stylistic and Vue without changing the default", async () => {
    const allman: StylisticConfig = { braceStyle: "allman" };
    const [defaultStylistic] = await stylistic();
    const [allmanStylistic] = await stylistic(allman);
    const vueConfigs = await vue({ stylistic: allman });
    const vueRules = vueConfigs.find(
      (config) => config.rules?.["vue/brace-style"],
    );

    expect(defaultStylistic.rules?.["style/brace-style"]).toEqual([
      "error",
      "stroustrup",
      { allowSingleLine: true },
    ]);
    expect(allmanStylistic.rules?.["style/brace-style"]).toEqual([
      "error",
      "allman",
      { allowSingleLine: true },
    ]);
    expect(vueRules?.rules?.["vue/brace-style"]).toEqual([
      "error",
      "allman",
      { allowSingleLine: true },
    ]);
  });

  it("adds AI working directories without dropping fork-specific ignores", async () => {
    const [config] = await ignores();

    expect(config.ignores).toEqual(
      expect.arrayContaining([
        "**/.context",
        "**/.claude",
        "**/.agents",
        "**/.*/skills",
        "**/routeTree.gen.ts",
      ]),
    );
  });
});
