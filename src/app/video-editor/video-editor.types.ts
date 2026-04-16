export interface CreateVodRequest {
  liveContentId: number;
  editedRanges: {
    startTimeSec: number;
    endTimeSec: number;
  }[];
}

export interface CreateVodResponse {
  liveContentId: number;
  originalVid: string;
  editedRanges: {
    startTimeSec: number;
    endTimeSec: number;
  }[];
}

export interface GetEditedVodResponse {
  liveDisplayTitle: string;
  editedRanges?: {
    startTimeSec: number;
    endTimeSec: number;
  }[];
}

export interface Section {
  startTimeSec: number;
  endTimeSec: number;
}

export interface PlayableSection extends Section {
  id: number;
}

export interface Boundary {
  left: number;
  right: number;
}

export type SliderType = 'left' | 'right' | 'none';

export type EditedVodUploadStatus = 'UPLOADING' | 'SUCCESS' | 'FAILED';

export interface TickConfig {
  maxXPos: number;
  tickUnit: number;
  tickLength: number;
  tickStyle: string;
  tickYPos?: number;
}

export interface LabelConfig {
  maxXPos: number;
  tickUnit: number;
  textPadding: { x: number; y: number };
  textAlignThreshold: number;
}

export interface TimelineLabelContent {
  from: number;
  to: number;
  text: string;
}

export interface VideoState {
  seekingVideoUrl: string;
  duration: number;
  pixelPerSecond: number;
  isUserInteracting: boolean;
  currentTimeSec: number;
  minPlayableSectionDuration: number;
  playableSections: PlayableSection[];
  savedPlayableSections: PlayableSection[];
  isPreviewMode: boolean;
  needScroll: boolean;
}
