/** @type {import('jest').Config} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src", "<rootDir>/tests"],
  testMatch: ["**/*.spec.ts"],
  transform: {
    "^.+\\.(tsx?|mjs|js)$": [
      "ts-jest",
      { tsconfig: { rootDir: ".", allowJs: true } },
    ],
  },
  transformIgnorePatterns: [
    "node_modules/\\.pnpm/(?!(better-auth|@better-auth\\+|@better-fetch\\+|better-call|jose|nanostores|@noble\\+|defu|rou3|uncrypto|kysely))",
  ],
  clearMocks: true,
};
