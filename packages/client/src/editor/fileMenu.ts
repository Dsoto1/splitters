import { isBuiltInMap } from '../mapIndex.ts';
import type { EditorApp } from './editorApp.ts';
import { $ } from './editorDom.ts';
import { openPublishDialog } from './ownerPublish.ts';
import { menuHeading, menuItem, popupMenu, type PopupMenu } from './popupMenu.ts';
import { checkSlot, officialMaps } from './publishSlot.ts';
import { exportMap } from './storage.ts';

/**
 * The top bar's File menu (MapMaker 2a, docs/MAPMAKER_SHELL.md; docs/EXPERIENCE_REVIEW.md 7.1): one button in place of
 * the six file buttons. New map…, Open…, Save (the first Save asks the name), Versions… (the open map's last saves),
 * Export and Import, Play with friends… (the menu's Match Setup on this map, set to Host online) and, for the owner,
 * Publish…. The items keep the old buttons' ids (`ed-new`, `ed-save`…), so the tour and the tests find them.
 */
export class FileMenu {
  private menu!: PopupMenu;

  constructor(readonly app: EditorApp) {}

  mount(): void {
    const btn = $<HTMLButtonElement>('ed-file-btn');
    const menu = document.createElement('div');
    menu.id = 'ed-file-menu';
    const saving = this.app.saving;
    const publish = menuItem('ed-publish', 'Publish…', {
      title: 'Publish this map as an official map, for everyone (owner only)',
      onClick: () => void openPublishDialog($<HTMLDialogElement>('ed-publish-dialog'), { doc: () => this.app.doc, builtIn: isBuiltInMap, official: officialMaps, check: checkSlot, toast: (t, err) => this.app.toast(t, err) }),
    });
    publish.classList.add('owner');
    publish.hidden = !this.app.owner;
    menu.append(
      menuItem('ed-new', 'New map…', { title: 'A new map: its size, what it starts with, theme, modes and players (all changeable later)', onClick: () => saving.newMapDialog() }),
      menuItem('ed-open', 'Open…', { title: 'Open a saved map, an unsaved draft or a template', onClick: () => saving.openDialog() }),
      menuItem('ed-save', 'Save', { key: 'Ctrl+S', title: 'Save in this browser (the first Save asks the name); each Save keeps a version', onClick: () => void saving.saveAsked() }),
      menuItem('ed-file-versions', 'Versions…', { title: "This map's last ten saves: Restore brings one back as an edit (Undo takes it back)", onClick: () => saving.openVersions() }),
      menuHeading('Files'),
      menuItem('ed-export', 'Export file', { title: 'Download the map file (.json) to keep or share', onClick: () => this.exportFile() }),
      menuItem('ed-import', 'Import file…', { title: 'Open a map file (.json) from your computer', onClick: () => $('ed-import-file').click() }),
      menuHeading('Play'),
      menuItem('ed-play-friends', 'Play with friends…', { title: "Host this map for friends: it is saved, then the menu's Match Setup opens on it set to Host online (a join code and an invite link)", onClick: () => void saving.playWithFriends() }),
      publish,
    );
    $('editor').append(menu);
    this.menu = popupMenu(btn, menu, { label: 'File', onOpen: () => this.sync() });
  }

  /** Items as things stand when it opens: Versions only for a saved map; Publish only for the owner. */
  private sync(): void {
    const publish = document.getElementById('ed-publish');
    if (publish) publish.hidden = !this.app.owner;
  }

  /** Export, keeping the identity the export stamped (map ID, version, hash), so the next export continues it. */
  exportFile(): void {
    const release = exportMap(this.app.doc).metadata.release;
    if (release) this.app.doc.metadata.release = release;
  }

  close(): void {
    this.menu?.close();
  }
}
