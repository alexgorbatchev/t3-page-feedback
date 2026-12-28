import { DensityProvider, ThemeProvider } from "@alexgorbatchev/shadcn";
import type { Preview } from "storybook-react-rsbuild";
import "../src/extension/panel/styles.css";

const preview: Preview = {
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <ThemeProvider defaultTheme="dark">
        <DensityProvider density="comfortable" touchOnMobile>
          <div className="w-[360px]">
            <Story />
          </div>
        </DensityProvider>
      </ThemeProvider>
    ),
  ],
};

export default preview;
