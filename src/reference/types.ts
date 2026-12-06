export interface DisciplineScoreSheetRound {
  id: string;
  class_name: string;
  class_type: string;
  judge_name: string;
  round_number?: number;
  blank_header?: boolean;
}
export interface DisciplineScoreSheetLine {
  selectionId: string;
  roundId: string;
  handler: string;
  dog: string;
  registration: string;
  breed?: string | null;
  division?: string | null;
  entryType?: string | null;
  jumpHeight?: string | null;
  runningPosition: number | null;
}
