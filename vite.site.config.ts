import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {posix} from "node:path";
import {defineConfig} from "vite";
import packageMetadata from "./package.json";

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));

const repositorySource = "https://github.com/hgridx/hgridx/blob/main/";
const markdownLink = /(\]\()(<[^>\n]+>|[^\s)]+)(?=\s|\))/g;

function repositoryLinks(markdown: string, file: string): string {
  return markdown.replace(markdownLink, (match, open: string, target: string) => {
    const address = target.startsWith("<") ? target.slice(1, -1) : target;
    if (/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(address)) return match;
    const relative = posix.normalize(posix.join(posix.dirname(file), address));
    return open + repositorySource + relative;
  });
}

const agentDocs = () => {
  const documents = packageMetadata.files.filter(file => file.startsWith("docs/") && file.endsWith(".md"));
  return [
    "# HGridX 사용자 문서",
    ...documents.map(file => repositoryLinks(readFileSync(path(`./${file}`), "utf8").trim(), file)),
  ].join("\n\n---\n\n") + "\n";
};

export default defineConfig({
  root: path("./site"),
  base: "./",
  plugins: [{
    name: "hgridx-agent-docs",
    configureServer(server) {
      server.middlewares.use("/llms-full.txt", (_request, response) => {
        response.setHeader("Content-Type", "text/plain; charset=utf-8");
        response.end(agentDocs());
      });
    },
    generateBundle() {
      this.emitFile({type: "asset", fileName: "llms-full.txt", source: agentDocs()});
    },
  }],
  server: {host: "127.0.0.1", port: 5175, strictPort: true},
  build: {
    outDir: path("./dist-site"),
    emptyOutDir: true,
    rollupOptions: {
      input: [
        "./site/index.html", "./site/tour/index.html", "./site/demo/index.html", "./site/demo/editing/index.html", "./site/demo/large-data/index.html",
        "./site/getting-started/index.html", "./site/guide/index.html", "./site/enterprise/index.html"
      ].map(path)
    }
  }
});
