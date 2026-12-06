// Vite supplies '/' locally and the deployment prefix in production builds.
export const publicAsset = (path: string) =>
  `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`;
