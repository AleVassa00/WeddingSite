// This entry is served by Vite in development and is excluded from the production inputs.
if (import.meta.env.DEV) {
  void import("./mountAdmin").then(({ mountAdmin }) => mountAdmin());
}
