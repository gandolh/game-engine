interface ImportMetaEnv {
  readonly BASE_URL: string;
  readonly DEV: boolean;
  readonly MODE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
  readonly url: string;
}

declare module "*.glsl?raw" {
  const src: string;
  export default src;
}

declare module "*.css";

declare module "*.css?inline" {
  const css: string;
  export default css;
}
