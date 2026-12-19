export interface WorkshopToolHandle {
  mount(): void;
  unmount(): void;
  resize?(): void;
}

export type WorkshopToolFactory = (container: HTMLElement) => WorkshopToolHandle;

export interface WorkshopToolEntry {
  id: string;
  slug: string;
  label: string;
  keywords: readonly string[];
  glyphId: number;
  load(): Promise<WorkshopToolFactory>;
}
