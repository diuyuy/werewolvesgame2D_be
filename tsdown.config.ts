import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["./src/index.ts"],
  format: ["esm"],
  sourcemap: true, // 소스 맵 생성 활성화
  clean: true,
});
