import { mergeRsbuildConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import tailwindcss from "@tailwindcss/postcss";
import type { StorybookConfig } from "storybook-react-rsbuild";

const config: StorybookConfig = {
  stories: ["../src/**/stories/*.stories.tsx"],
  framework: "storybook-react-rsbuild",
  rsbuildFinal: (config) =>
    mergeRsbuildConfig(config, {
      plugins: [pluginReact()],
      tools: {
        postcss: {
          postcssOptions: {
            plugins: [tailwindcss()],
          },
        },
      },
    }),
};

export default config;
