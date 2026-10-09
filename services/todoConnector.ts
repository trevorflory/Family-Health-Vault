/**
 * Future external to-do sync (Todoist / Asana / etc.) and kitchen ESP32 checklist.
 * No live OAuth or firmware in this pass — contracts + readiness only.
 */

export interface ExternalTodoItem {
  id: string;
  label: string;
  dueDateKey?: string;
  patientId?: string;
  done?: boolean;
}

export interface TodoConnector {
  readonly provider: 'todoist' | 'asana' | 'other';
  listOpenTodos(): Promise<ExternalTodoItem[]>;
  markDone(id: string, done: boolean): Promise<void>;
}

/** Placeholder until OAuth connectors ship. */
export const stubTodoConnector: TodoConnector = {
  provider: 'other',
  async listOpenTodos() {
    return [];
  },
  async markDone() {
    // no-op
  },
};

export const EXTERNAL_TODO_READINESS = {
  label: 'Todoist / external todos',
  status: 'coming soon',
  summary:
    'OAuth connector will pull open tasks into Today and push med checkmarks out. Not live yet.',
} as const;

/**
 * Kitchen-counter ESP32 touch checklist — mark meds given over local Wi‑Fi.
 * Payload shape reserved for a future firmware bridge.
 */
export interface Esp32ChecklistMarkPayload {
  patientId: string;
  medicationId: string;
  dateKey: string;
  given: boolean;
  deviceId: string;
}

export interface Esp32ChecklistBridge {
  readonly kind: 'esp32_med_checklist';
  /** Accept a mark-done event from the device (no-op stub). */
  applyMark(payload: Esp32ChecklistMarkPayload): Promise<void>;
}

export const stubEsp32ChecklistBridge: Esp32ChecklistBridge = {
  kind: 'esp32_med_checklist',
  async applyMark() {
    // no-op until firmware + local HTTPS endpoint ship
  },
};

export const ESP32_CHECKLIST_READINESS = {
  label: 'Kitchen ESP32 checklist',
  status: 'coming soon',
  summary:
    'Future touchscreen beside the meds bottle — checks sync into vault MedDoseMarks. Stub only.',
} as const;
