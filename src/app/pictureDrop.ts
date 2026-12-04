// While a window that takes pictures is open (Insert ▸ Figure), files
// dropped from Finder go to it rather than into the document
// (actions/file.ts routes the desktop app's drops).
let dropTarget: ((paths: string[]) => void) | null = null
export function setPictureDropTarget(f: ((paths: string[]) => void) | null): void { dropTarget = f }
export function pictureTarget(): ((paths: string[]) => void) | null { return dropTarget }

// While a window with a box that takes a text file is open (the Unit
// cell's CIF), files with its extensions dropped anywhere on the window
// go into that box; true when taken.
let textTarget: ((paths: string[]) => boolean) | null = null
export function setTextDropTarget(f: ((paths: string[]) => boolean) | null): void { textTarget = f }
export function textDropTarget(): ((paths: string[]) => boolean) | null { return textTarget }
