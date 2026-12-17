const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

class MarkdownView {}
const pluginModule = { exports: {} };
runInNewContext(readFileSync(require.resolve("../main.js"), "utf8"), {
  module: pluginModule,
  require: () => ({
    Plugin: class {},
    PluginSettingTab: class {},
    MarkdownView,
    getAllTags: () => ["#meeting/weekly"],
  }),
});

async function openNote(viewModes, frontmatter) {
  const plugin = new pluginModule.exports();
  let open;
  const state = { state: { mode: "source", source: false } };
  plugin.app = {
    vault: { config: { livePreview: true } },
    metadataCache: { getFileCache: () => ({ frontmatter }) },
    workspace: {
      iterateAllLeaves() {},
      on: (_, callback) => { open = callback; },
    },
  };
  plugin.loadData = async () => JSON.parse(JSON.stringify({
    debounceTimeout: 0,
    tags: viewModes.map((viewMode) => ({ tag: "Meeting", viewMode })),
  }));
  plugin.addSettingTab = () => {};
  plugin.registerEvent = () => {};
  await plugin.onload();
  await open({
    view: Object.assign(new MarkdownView(), { file: { basename: "Weekly" } }),
    getViewState: () => state,
    setViewState: async () => {},
  });
  return state.state;
}

(async () => {
  assert.deepEqual(await openNote(["reading-source"]), { mode: "preview", source: true });
  assert.deepEqual(await openNote(["reading-source", "reading-live"], { obsidianEditingMode: "source" }),
    { mode: "preview", source: false });
  assert.deepEqual(await openNote(["obsidianUIMode: preview"]), { mode: "preview", source: false });
  assert.deepEqual(await openNote(["obsidianUIMode: preview"], { obsidianEditingMode: "source" }),
    { mode: "preview", source: true });
  assert.deepEqual(await openNote(["reading-source", "default"]), { mode: "source", source: false });
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
