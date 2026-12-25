import react from "@vitejs/plugin-react-swc";
import { componentTagger } from "lovable-tagger";
import { defineConfig } from "vite";

// The website. The web app at /app/ and the school schedule maker at /school/ have their own configs (see vite.shared.ts).
export default defineConfig(({ mode }) => ({
  server: { host: "::", port: 8080 },
  plugins: [react(), mode === "development" && componentTagger()],
  build: { target: "es2020" },
}));
