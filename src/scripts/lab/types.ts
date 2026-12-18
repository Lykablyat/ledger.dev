export interface LabSpecimenHandle {
  mount(): void;
  unmount(): void;
  resize(): void;
}

export interface LabSpecimenEntry {
  id: string;
  label: string;
  subtitle: string;
  glyphId: number;
  create(container: HTMLElement): LabSpecimenHandle;
}
