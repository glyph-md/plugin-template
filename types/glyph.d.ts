// Glyph plugin API (0.30.0). Mirrors what the host passes to `activate(ctx)`.
// Imported as `import type { PluginModule } from "glyph"`; type-only, so the
// bundler drops it (there is no runtime "glyph" package).
//
// The API is unstable until 1.0: the host accepts any declared `apiVersion`
// inside its compatibility window, from the floor (0.16.0) up to the host's
// own app version. Declare the app version you built against; every release
// widens the window at the top, and only a breaking contract change moves the
// floor, so a plugin keeps working until the contract actually breaks. A
// caret grants nothing below 1.0.
//
// Plugins are sandboxed by default: without a manifest "sandbox" flag (or
// with "sandbox": true) they run in an isolated worker and get a subset of
// this ctx: commands, ui.addStyles, ui.addColorScheme, exporters, documents,
// workspace, assets, spellcheck, settings, notify, and registerTranslations.
// The markdown APIs, DOM mounts (addStatusBarItem/addSidebarPanel/
// addSettingsPanel/addWorkspaceSettingsPanel/openOverlay/showContextMenu/
// registerTabView), documents.registerDocumentView/getRenderedHtml/imageUrl, reading translations (i18n), the app state APIs
// (ui.filterFileTree/openTab/onThemeChange, the active document,
// workspace.getRoot/onChange, vault, navigation), workspace writes and settings (workspace.createFile/
// getSettings/setSettings), and spell-check engines (spellcheck.registerEngine)
// are main-context only; declaring "sandbox": false
// unlocks them but requires the user to accept a separate full-access warning.
declare module "glyph" {
  export type Disposer = () => void;

  export interface SiteThemeContribution {
    /** Id referenced from .glyph/site.json, e.g. "solarized". */
    id: string;
    /** Human-readable name shown in docs and error messages. */
    label: string;
    css: string;
  }

  /**
   * 0.28.0: a color scheme for the picker in Settings > Appearance. Its CSS sets
   * the app's color tokens on `:root` and `:root.dark`.
   */
  export interface ColorSchemeContribution {
    /** Unique within the plugin; two plugins may use the same id. */
    id: string;
    /** The scheme's name in the picker. */
    label: string;
    css: string;
  }

  export interface CommandContribution {
    id: string;
    title: string;
    run: () => void | Promise<void>;
    /** 0.26.0: also list it in this native menu (desktop). */
    menu?: "file" | "view";
    /**
     * 0.26.0: the default keyboard shortcut, as an accelerator such as
     * "CmdOrCtrl+Shift+T". It must hold CmdOrCtrl or Alt, and cannot be a chord
     * text editing needs (CmdOrCtrl with A, C, V, X, Y, Z, or Shift+Z); one the
     * app does not take is dropped and the command stays. The user can rebind
     * it under Settings, Hotkeys.
     */
    shortcut?: string;
    /** 0.26.0: offer the command only while a folder workspace is open. */
    when?: "workspace";
    /**
     * 0.30.0: SVG markup shown beside the title in the palette and on the action
     * bar. Drawn as a mask in the text color, so only its shape counts.
     */
    icon?: string;
    /**
     * 0.30.0: also show the command as a button on the action bar, beside the
     * tabs. It needs an `icon`; without one it gets no button and the command
     * stays.
     */
    actionBar?: boolean;
  }

  export interface MountContribution {
    id: string;
    mount: (el: HTMLElement, registerCleanup: (cleanup: Disposer) => void) => void;
  }

  export type StatusBarItemContribution = MountContribution;

  /**
   * A titled sidebar section, rendered below the built-in Outline or (0.26.0)
   * as a block in the Files panel.
   */
  export interface SidebarPanelContribution extends MountContribution {
    title: string;
    /**
     * 0.26.0: "files" puts the panel in the Files panel, below the tree, as a
     * block the user can collapse and resize, whether or not the note has
     * headings. Absent or "outline" keeps it below the outline.
     */
    location?: "outline" | "files";
    /**
     * 0.26.0: height bounds of a "files" block in pixels: the smallest the
     * divider allows, and how far the block grows on its own before it scrolls.
     * Both must be finite and not negative, or the panel is refused.
     */
    frame?: { min: number; naturalMax?: number };
    /**
     * 0.26.0: fills the heading of a "files" block after its title (a count, a
     * button). While the block is collapsed, the block element around both
     * mounts carries `data-collapsed`, for a stylesheet to key on.
     */
    mountHeading?: MountContribution["mount"];
  }

  /**
   * 0.30.0: a view that opens in a tab of its own, beside the document tabs. The
   * tab belongs to the open workspace: it is restored with the workspace's
   * session, joins back and forward history, and closes with the workspace or
   * when the view is removed. Closing the window does not wait for its cleanup,
   * so a view saves what it edits as it goes.
   */
  export interface TabViewContribution extends MountContribution {
    /** The tab's label, read whenever the tab bar draws. */
    title: () => string;
    /** SVG markup for the tab's icon; see {@link CommandContribution.icon}. */
    icon?: string;
    /** Run by View > Zoom In, Zoom Out, and Actual Size while the tab is in front. */
    zoom?: { in: () => void; out: () => void; reset: () => void };
  }

  /** 0.30.0: the open document a {@link DocumentViewContribution} draws. */
  export interface ViewedDocument {
    /** Absolute path. */
    readonly path: string;
    /** Its text now. */
    getText(): string;
    /**
     * Run `listener` after the text changes other than by the view's own
     * {@link commit}, as when the file changes on disk or an edit is undone.
     */
    onChange(listener: () => void): Disposer;
    /** Whether the tab is being read or edited; always `view` for a view that is not `editable`. */
    getMode(): "view" | "edit";
    /** Run `listener` after {@link getMode} changes. */
    onModeChange(listener: () => void): Disposer;
    /**
     * Make `text` the whole document, as one step of the tab's undo history and
     * unsaved until the app saves it like any other edit. False when the view or
     * its tab is gone and nothing changed. Throws for a view that is not
     * `editable`.
     */
    commit(text: string): boolean;
  }

  /** 0.30.0: what an editable view shows once the user has picked a file and it has settled. */
  export interface DocumentViewSnapshot {
    /** The element the view drew into, for geometry and computed styles. Leave it as it is. */
    live: HTMLElement;
    /**
     * A copy of it to build the export from, with every checkbox as on screen.
     * The app embeds the images of what you return and removes what a plugin's
     * block shows only in the app. Move nodes out of the copy rather than cloning
     * them, so that `html` and `epub` get their diagrams drawn for the page.
     */
    copy: HTMLElement;
  }

  export type DocumentViewPageFormat = "html" | "epub" | "docx";

  /** 0.30.0: a rectangle of an {@link ExportedBoard}, in CSS pixels from the board's top left. */
  export interface ExportedBox {
    /** A group is drawn under the edges, a card over them. */
    kind: "group" | "card";
    x: number;
    y: number;
    width: number;
    height: number;
    /** A color as `#rrggbb` or the `rgb()` a computed style gives. */
    borderColor: string;
    /** A color in the same forms; the text on it is dark. */
    background: string;
    /** Small text at the top of a group. */
    label?: string;
    /** What a card holds: the element's children become selectable text, vector drawings, and PNG or JPEG images. */
    content?: HTMLElement;
  }

  /** 0.30.0: a drawing laid out on one page of its own size. */
  export interface ExportedBoard {
    /** In CSS pixels. */
    width: number;
    height: number;
    boxes: ExportedBox[];
    /** An SVG document of the board's size for the lines between boxes, with no CSS of its own. */
    edges: string;
  }

  /**
   * 0.30.0: how an editable view is exported. Both functions answer at once,
   * without a promise, and return null when there is nothing to export.
   */
  export interface DocumentViewExports {
    /**
     * The page for a format that carries HTML. The app's styles and the plugin's
     * travel with `html` and `epub`; `docx` keeps text, headings, lists,
     * tables, and links alone.
     */
    page(view: DocumentViewSnapshot, format: DocumentViewPageFormat): HTMLElement | null;
    /** The board drawn to PDF. */
    board(view: DocumentViewSnapshot): ExportedBoard | null;
  }

  /** 0.30.0: how the app offers a new document of a {@link DocumentViewContribution}'s type. */
  export interface NewDocumentContribution {
    /** The label of the entry, such as "New Canvas", read whenever it is drawn. */
    title: () => string;
    /** SVG markup for its icon; see {@link CommandContribution.icon}. */
    icon?: string;
    /** What the new file holds. */
    content: string;
  }

  /**
   * 0.30.0: a view of a whole document, for the extensions a plugin owns. Unless
   * it is `editable`, the app scrolls it, searches it, prints and exports what it
   * draws, and shows the file's source beside it in split mode and in place of it
   * in edit mode, and nothing is written back to the file.
   */
  export interface DocumentViewContribution {
    /** Unique within the plugin. */
    id: string;
    /** Extensions without the dot, opened the way a {@link FileTypeContribution}'s are. */
    extensions: readonly string[];
    /** The language the source is highlighted as. */
    language: string;
    /** Names the document type in the Open File dialog, read whenever it opens. */
    title: () => string;
    /** SVG markup for its files' icon wherever the app lists them; see {@link CommandContribution.icon}. */
    icon?: string;
    /**
     * Adds a "New ..." entry to the file tree's menu and the empty workspace. The
     * file is named "Untitled" with the first of {@link extensions}, and opens in
     * edit mode.
     */
    create?: NewDocumentContribution;
    /**
     * The prose in the document's text, for what reads the open document: the
     * assistant and read aloud. Null when there is none. Without it, they get
     * nothing. Runs on every edit, so answer fast.
     */
    toText?: (text: string) => string | null;
    /**
     * The view edits the document through {@link ViewedDocument.commit}. It then
     * fills the tab in view and edit mode alike, scrolls itself, and has no
     * split mode, find, or print, and an export only through {@link exports}.
     * Commit what the user is typing when its field loses focus, which the app
     * sees to before it saves, exports or closes the tab or changes its mode, and
     * in a cleanup, the last moment a commit is taken. Undo keys pressed in a
     * text field are left to that field. Escape leaves focus mode unless the view
     * calls `preventDefault()` on it. The view clips what it draws, a
     * `position: fixed` element included.
     */
    editable?: boolean;
    /** How an `editable` view is exported; without it, it is not. */
    exports?: DocumentViewExports;
    /**
     * Draw the document into `el`, and again when {@link ViewedDocument.onChange}
     * says so. While something in it is still pending, mark its element
     * `aria-busy="true"` so exports wait. A mount that throws leaves the source
     * on screen instead. What a view that is not `editable` draws is
     * exported as it is, links included.
     */
    mount: (
      el: HTMLElement,
      doc: ViewedDocument,
      registerCleanup: (cleanup: Disposer) => void,
    ) => void;
  }

  /** 0.30.0: options of `markdown.mount`. */
  export interface MarkdownMountOptions {
    /** The document the markdown belongs to; its relative images resolve against it. */
    filePath?: string;
    /**
     * The user clicked the checkbox of the task on this line (from 1) of the
     * markdown. Change the text there and mount it again. Without it the
     * checkboxes cannot be clicked.
     */
    onTaskToggle?: (line: number) => void;
  }

  /** 0.30.0: an entry of a {@link ContextMenuContribution} that does something. */
  export interface MenuActionItem {
    kind: "action";
    label: string;
    onSelect: () => void;
    /** Marks a destructive action. */
    danger?: boolean;
  }

  /** 0.30.0: an entry of a {@link ContextMenuContribution}. */
  export type MenuItem =
    | MenuActionItem
    | { kind: "separator" }
    | { kind: "submenu"; label: string; items: MenuActionItem[] };

  /** 0.30.0: a menu at a point of the window, as a `contextmenu` event gives it. */
  export interface ContextMenuContribution {
    /** In CSS pixels from the window's top left; the app keeps the menu on screen. */
    x: number;
    y: number;
    items: MenuItem[];
  }

  /** 0.26.0: a list of workspace files shown in place of the file tree. */
  export interface FileTreeFilter {
    /** Heading above the list, e.g. "#project (3)". */
    label: string;
    /**
     * Workspace files in the order to list them, absolute or relative to the
     * workspace root. A path outside the workspace is refused.
     */
    paths: readonly string[];
    /** The user dismissed the list; dispose the filter. */
    onClear: () => void;
  }

  /** 0.26.0: a tab in Workspace Settings. */
  export interface WorkspaceSettingsPanelContribution extends MountContribution {
    /** The tab's label. */
    title: string;
  }

  /** 0.26.0: what `workspace.createFile` did. */
  export interface CreatedFile {
    /** Absolute path of the file, spelled as it is on disk. */
    path: string;
    /** False when a file was already there and was left as it is. */
    created: boolean;
  }

  /** 0.26.0: what an exporter needs to make its output look like the app. */
  export interface ExportDocument {
    title: string;
    /** Every style rule the app applies, so the body HTML renders as it does in the app. */
    css: string;
    /** The app's dark colors apply under `html.dark`. */
    dark: boolean;
  }

  /**
   * An export format. The host prepares the rendered document, asks for a
   * save location, and writes the file; `build` only turns HTML into contents.
   * Appears in the palette as "Export: <label>…" and (0.26.0) in File > Export.
   */
  export interface ExporterContribution {
    id: string;
    label: string;
    /** File extension without the dot, e.g. "html". */
    extension: string;
    build: (bodyHtml: string, doc: ExportDocument) => Promise<Uint8Array | string>;
  }

  /** 0.26.0: content shown over the whole app, with the window taken fullscreen. */
  export interface OverlayContribution extends MountContribution {
    /** Accessible name of the overlay. */
    label: string;
  }

  /** remark/rehype plugin in the shape react-markdown accepts. */
  export type MarkdownPlugin = unknown;

  /**
   * 0.25.0: a rehype plugin that loads only once a document needs it, so a heavy
   * renderer (KaTeX for math) costs nothing until then.
   */
  export interface LazyMarkdownPlugin {
    /** A cheap check of a document's markdown. True starts the load. */
    detect(markdown: string): boolean;
    /** Import the plugin. Runs once, for the first document `detect` accepts. */
    load(): Promise<MarkdownPlugin>;
  }

  /** What a fenced renderer receives. */
  export interface FencedRendererProps {
    code: string;
    /**
     * 0.25.0: open an image zoomable over the document. Absent where the host
     * offers no zoom; exports strip the interactive attributes a render adds.
     */
    openLightbox?: (src: string, label: string) => void;
    /**
     * 0.28.0: replace the block's body with `code` in the open document, or the
     * whole file for a document that renders as this one block, as one edit the
     * user can undo. Resolves false, writing nothing, when the document no longer
     * holds the block as it rendered. Absent where the block cannot be saved: an
     * embedded note, a link preview, a canvas card, a notebook, AI chat, an export.
     */
    updateCode?: (code: string) => Promise<boolean>;
  }

  /**
   * 0.25.0: a framework-agnostic fenced renderer that draws into `el`, like the
   * panel mounts. When the block's props change, the previous cleanups run and
   * it is mounted again over its previous output, so it can keep that on
   * screen until the new render is ready (set aria-busy on `el` meanwhile).
   * Prefer it: a plugin cannot use the host's React.
   */
  export interface FencedRendererMount {
    mount(
      el: HTMLElement,
      props: FencedRendererProps,
      registerCleanup: (cleanup: Disposer) => void,
    ): void;
  }

  export interface FencedRendererOptions {
    /**
     * 0.25.0: light-theme markup (typically an SVG) for print, PDF, and
     * website export, which cannot reuse a live render drawn in the app
     * theme's colors. The host sanitizes it, and a website export drops its
     * image references other than `data:` URLs.
     */
    renderStatic?: (code: string) => Promise<string>;
  }

  /**
   * 0.25.0: a document type your plugin opens. Files with these extensions
   * open in the viewer and render as one fenced `language` block, so pair it
   * with a fenced renderer for that language. The language is letters, digits,
   * `-`, and `_`; the extensions letters and digits; and types Glyph opens
   * itself (markdown, images, media) are refused.
   */
  export interface FileTypeContribution {
    /** Extensions without the dot, e.g. ["d2"]. */
    extensions: readonly string[];
    language: string;
  }

  /** 0.25.0: read the translations you registered. Not available in the sandbox. */
  export interface I18nApi {
    /** Translate `namespace:key` in the app's current language, with i18next `{{name}}` values. */
    t(key: string, values?: Record<string, unknown>): string;
    /** Run `listener` after the app switches language, to refresh strings already on screen. */
    onLanguageChange(listener: () => void): Disposer;
  }

  /** A spell-check dictionary contributed for one language. */
  export interface DictionaryContribution {
    /** Language code stored in the editor setting, e.g. "fa". */
    language: string;
    /** Label shown in the Settings language picker, e.g. "فارسی (Persian)". */
    label: string;
    /** Produce the Hunspell text; called only once the language is selected. */
    load: () => Promise<{ aff: string; dic: string }>;
    /**
     * ISO 15924 script codes this dictionary covers (e.g. ["Arab"]);
     * words in other scripts are never checked against it. Defaults to
     * the language code's likely script, so most dictionaries omit it.
     * Hosts that predate the field ignore it and infer instead.
     */
    scripts?: readonly string[];
  }

  /** 0.28.0: one dictionary, loaded by a spell-check engine. */
  export interface SpellChecker {
    correct(word: string): boolean;
    suggest(word: string): string[];
    /** Accept a word for the rest of the session ("Add to Dictionary"). */
    add(word: string): void;
    /** Free the dictionary once it is replaced or removed, or its engine is. */
    dispose?(): void;
  }

  /** 0.28.0: builds a checker from a dictionary's Hunspell `.aff`/`.dic` text. */
  export interface SpellcheckEngine {
    create(aff: string, dic: string): Promise<SpellChecker>;
  }

  /** 0.26.0: the document in the active tab. */
  export interface ActiveDocument {
    /** Absolute path, or the placeholder name of a document not saved yet. */
    path: string;
    /** Its text, unsaved edits included; null while it loads or when it has none (an image). */
    text: string | null;
    /** The text the user has selected in the window, empty when none. */
    selection: string;
  }

  /** 0.26.0: one inbound link to a note. */
  export interface Backlink {
    /** Absolute path of the note the link is in. */
    source: string;
    /** 1-based source line of the link. */
    line: number;
    /** The line's text, trimmed to a readable length. */
    snippet: string;
  }

  /** 0.26.0 */
  export interface TagCount {
    tag: string;
    /** Files carrying the tag or a tag nested under it. */
    count: number;
  }

  /** 0.26.0 */
  export interface GraphNode {
    /** Absolute file path, the unique node id. */
    id: string;
    /** File name without its extension. */
    label: string;
    /** Number of distinct neighbours, in either direction. */
    degree: number;
    orphan: boolean;
  }

  /** 0.26.0: a resolved link; `source` and `target` are node ids. */
  export interface GraphEdge {
    source: string;
    target: string;
  }

  /**
   * 0.26.0: read-only queries over the workspace index. Requires the
   * `workspace:read` permission; paths are absolute. Not available in the
   * sandbox.
   */
  export interface VaultApi {
    /** Every indexed note and the resolved links between them. */
    graph(): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }>;
    /** Inbound links to the note at `path`. */
    backlinks(path: string): Promise<Backlink[]>;
    /** Every tag with the number of files carrying it or a tag nested under it. */
    tags(): Promise<TagCount[]>;
    /** Files carrying `tag` or a tag nested under it. */
    pathsWithTag(tag: string): Promise<string[]>;
    /**
     * Whether indexing stopped short of the whole workspace (it is too large).
     * Every other answer then covers only the part that was indexed.
     */
    status(): Promise<{ truncated: boolean }>;
    /** Run `listener` after the index changes: an edit, a rename, another workspace. */
    onChange(listener: () => void): Disposer;
  }

  /** 0.26.0: move the app to a document. Not available in the sandbox. */
  export interface NavigationApi {
    /**
     * Open a workspace file in a tab, or switch to its tab. `path` is absolute
     * or relative to the workspace root; a path outside it throws, as does a
     * call with no workspace open. `line` (1-based) scrolls the rendered
     * document to that source line; it has no effect when the note opens in
     * another window or shows no rendered view. Needs no permission.
     */
    openFile(path: string, options?: { line?: number }): void;
    /**
     * 0.30.0: open a link in the user's browser, or mail or phone app, asking
     * first when the user's settings say so. Throws for a scheme other than
     * `http`, `https`, `mailto`, and `tel`. Needs no permission.
     */
    openExternal(url: string): void;
  }

  export interface GlyphPluginContext {
    readonly apiVersion: string;
    readonly commands: { register(command: CommandContribution): Disposer };
    readonly ui: {
      addStatusBarItem(item: StatusBarItemContribution): Disposer;
      /** API 1.1 */
      addSidebarPanel(panel: SidebarPanelContribution): Disposer;
      /** API 1.1: one settings UI per plugin, shown in Settings, Plugins. */
      addSettingsPanel(panel: MountContribution): Disposer;
      /**
       * 0.26.0: add a tab to Workspace Settings, for what the plugin keeps per
       * workspace (see `workspace.getSettings`).
       */
      addWorkspaceSettingsPanel(panel: WorkspaceSettingsPanelContribution): Disposer;
      /**
       * 0.26.0: list `paths` in place of the file tree until the returned
       * disposer runs. One filter shows at a time, the newest. Throws for a
       * malformed filter, a path outside the workspace, or when no workspace
       * is open.
       */
      filterFileTree(filter: FileTreeFilter): Disposer;
      /**
       * API 1.2: inject a stylesheet after app styles (custom CSS; a scheme the
       * user should be able to pick goes through `addColorScheme`); removed on
       * unload.
       */
      addStyles(css: string): Disposer;
      /**
       * 0.28.0: offer a color scheme in the Settings > Appearance picker. Only
       * the scheme the user picks is injected, after the app styles and before
       * `addStyles` sheets. Throws when the id or label is not a non-empty
       * string or the css is not a string. In the sandbox such a scheme, or one
       * whose CSS references a URL, is dropped with a console error instead.
       * Removed on unload.
       */
      addColorScheme(scheme: ColorSchemeContribution): Disposer;
      /**
       * 0.26.0: open an overlay over the whole app, replacing any open one.
       * Escape closes it and runs its cleanups, as does the returned disposer.
       */
      openOverlay(overlay: OverlayContribution): Disposer;
      /**
       * 0.30.0: open one of the app's menus, replacing any open one. It closes
       * when the user picks an entry or dismisses it, or through the returned
       * disposer. Call `preventDefault` on the `contextmenu` event it answers, or
       * the app opens its own menu too. Throws for a malformed menu. Not available
       * to sandboxed plugins; see {@link addStatusBarItem}.
       */
      showContextMenu(menu: ContextMenuContribution): Disposer;
      /**
       * 0.30.0: register a view that opens in a tab; see
       * {@link TabViewContribution}. Throws without an id, a title function, and
       * a mount function, or for an icon that is not a string.
       */
      registerTabView(view: TabViewContribution): Disposer;
      /**
       * 0.30.0: open the tab of a view this plugin registered, or switch to it.
       * Throws for a view it has not registered, and does nothing while no
       * workspace is open.
       */
      openTab(viewId: string): void;
      /**
       * 0.30.0: run `listener` after the app's colors change: light or dark, the
       * picked color scheme, or a plugin stylesheet. For a view that draws with
       * the CSS variables' values, such as a canvas; CSS follows by itself.
       */
      onThemeChange(listener: () => void): Disposer;
    };
    readonly markdown: {
      registerRemarkPlugin(plugin: MarkdownPlugin): Disposer;
      /**
       * 0.25.0: a {@link LazyMarkdownPlugin} loads only for documents that need it.
       *
       * Math: wrap rendered math in an element carrying its TeX source in
       * `data-math-source`, plus `data-math-display` for block math. PDF export
       * rasterizes the blocks and PDF and Word fall back to the source.
       */
      registerRehypePlugin(plugin: MarkdownPlugin | LazyMarkdownPlugin): Disposer;
      /**
       * While a render is still pending, mark its element aria-busy="true" so
       * exports wait for it.
       */
      registerFencedRenderer(
        language: string,
        render: FencedRendererMount | ((props: FencedRendererProps) => unknown),
        options?: FencedRendererOptions,
      ): Disposer;
      /**
       * 0.30.0: render `markdown` into `el` the way the app renders a document:
       * sanitized HTML, highlighting, and whatever plugins add. Give `el` the
       * `markdown-body` class for the app's styles and leave its content to the app
       * until the returned disposer runs. `el` must be an element of the plugin's
       * own that nothing else renders into. To change the markdown, dispose and mount
       * again on the same element; what did not change stays in place. Throws for
       * an element that already holds a mount. Not available to sandboxed plugins.
       */
      mount(el: HTMLElement, markdown: string, options?: MarkdownMountOptions): Disposer;
    };
    /** 0.25.0: open files of your own document type. */
    readonly documents: {
      registerFileType(fileType: FileTypeContribution): Disposer;
      /**
       * 0.30.0: open files with these extensions in a view of the plugin's own; see
       * {@link DocumentViewContribution}. Throws for a malformed view or an
       * extension the app has a viewer for. Not available to sandboxed plugins.
       */
      registerDocumentView(view: DocumentViewContribution): Disposer;
      /**
       * 0.26.0: the active document, or null when no document tab is active.
       * Needs no permission.
       */
      getActive(): ActiveDocument | null;
      /**
       * 0.26.0: run `listener` when another document becomes active, or none.
       * Typing in the active one does not count.
       */
      onActiveChange(listener: () => void): Disposer;
      /**
       * 0.26.0: the active document's rendered HTML as exporters receive it, or
       * null when nothing is rendered. Main-context only: sandboxed plugins
       * see document content only through an export the user runs.
       */
      getRenderedHtml(): Promise<string | null>;
      /**
       * 0.30.0: a URL for an `<img>` showing the image file at `path`, relative to
       * the folder of the document at `documentPath`. Null when `path` is no image,
       * or when it leads out of the workspace the document is in. Not available to
       * sandboxed plugins.
       */
      imageUrl(path: string, documentPath: string): Promise<string | null>;
    };
    /** Read your own bundled files (the manifest's `files` list); no permission needed. */
    readonly assets: {
      readText(path: string): Promise<string>;
      readBinary(path: string): Promise<Uint8Array>;
    };
    /**
     * Reading requires the `workspace:read` permission in manifest.json, and
     * writing `workspace:write`. Paths are workspace-relative.
     */
    readonly workspace: {
      readFile(path: string): Promise<string>;
      listFiles(): Promise<string[]>;
      /** 0.26.0: absolute path of the opened workspace, or null when none is open. */
      getRoot(): string | null;
      /** 0.26.0: run `listener` when the workspace opens, closes, or changes. */
      onChange(listener: () => void): Disposer;
      /**
       * 0.26.0: create a file with `content`, along with any folders it needs.
       * It never replaces a file: one that is already there is left as it is
       * and reported with `created: false`. A hidden file or folder (a name
       * starting with a dot) is refused. Requires `workspace:write`.
       */
      createFile(path: string, content?: string): Promise<CreatedFile>;
      /**
       * 0.26.0: what this plugin keeps for the opened workspace, empty when it
       * has saved nothing. It lives in the workspace's `.glyph/config.json`, so
       * it travels with the folder and can be edited by hand: check the values.
       * Requires `workspace:read`.
       */
      getSettings(): Promise<Record<string, unknown>>;
      /**
       * 0.26.0: replace what this plugin keeps for the opened workspace, at
       * most 64 KiB as JSON. Requires `workspace:write`.
       */
      setSettings(settings: Record<string, unknown>): Promise<void>;
    };
    /** 0.26.0: query the workspace index. Requires `workspace:read`. */
    readonly vault: VaultApi;
    /** 0.26.0: open workspace files. */
    readonly navigation: NavigationApi;
    /** API 1.1 */
    readonly exporters: {
      register(exporter: ExporterContribution): Disposer;
      /**
       * API 0.17: contribute a theme for the website export. The CSS is
       * appended to the exported site's shared style.css after the chrome
       * (header, nav, outline); workspaces select it via the theme field of
       * .glyph/site.json.
       */
      registerSiteTheme(theme: SiteThemeContribution): Disposer;
    };
    /**
     * API 1.1: per-plugin persisted settings. Hydrated before activate, so
     * `get` is synchronous; `set` persists in the background.
     */
    readonly settings: {
      get<T = unknown>(key: string): T | undefined;
      set(key: string, value: unknown): void;
    };
    /** 0.25.0: read your translations in the app's language. */
    readonly i18n: I18nApi;
    /** Contribute a spell-check dictionary; appears in Settings → Editor. */
    readonly spellcheck: {
      registerDictionary(dictionary: DictionaryContribution): Disposer;
      /**
       * 0.28.0: check every dictionary with this engine instead of the
       * built-in one, which skips compounding. The disposer restores the
       * previous engine. Not available in the sandbox.
       */
      registerEngine(engine: SpellcheckEngine): Disposer;
    };
    notify(message: string): void;
    registerTranslations(
      locale: string,
      namespace: string,
      resources: Record<string, unknown>,
    ): void;
  }

  export interface PluginModule {
    activate(ctx: GlyphPluginContext): void | Promise<void>;
    deactivate?(): void;
  }
}
