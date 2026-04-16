declare namespace VideoEditor {
  interface PlayableSection extends Section {
    id: number;
  }

  interface Section {
    startTimeSec: number;
    endTimeSec: number;
  }

  interface Boundary {
    left: number;
    right: number;
  }

  type SliderType = 'left' | 'right' | 'none';

  type EditedVodUploadStatus = 'UPLOADING' | 'SUCCESS' | 'FAILED';

  interface TickConfig {
    maxXPos: number;
    tickUnit: number;
    tickLength: number;
    tickStyle: string;
    tickYPos?: number;
  }

  interface LabelConfig {
    maxXPos: number;
    tickUnit: number;
    textPadding: { x: number; y: number };
    textAlignThreshold: number;
  }

  interface TimelineLabelContent {
    from: number;
    to: number;
    text: string;
  }
}

declare namespace Libs {
  type Direction = 'left' | 'right' | 'up' | 'down';
}
