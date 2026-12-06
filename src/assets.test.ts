import { it, expect } from "vitest";
import { publicAsset } from "./assets";
it("public files use the same deployment prefix as the Vite build", () => {
  expect(publicAsset("cwags-logo.png")).toBe(
    `${import.meta.env.BASE_URL}cwags-logo.png`,
  );
  expect(publicAsset("/cwags-logo.png")).toBe(
    `${import.meta.env.BASE_URL}cwags-logo.png`,
  );
});

