import {Injectable, Signal, signal, WritableSignal} from '@angular/core';
import {isEqual} from 'lodash-es';

@Injectable()
export class VideoStateService {
  get seekingVideoUrl(): Signal<string> {
    return this.state.seekingVideoUrl.asReadonly();
  }

  get duration(): Signal<number> {
    return this.state.duration.asReadonly();
  }

  get pixelPerSecond(): Signal<number> {
    return this.state.pixelPerSecond.asReadonly();
  }

  get isUserInteracting(): Signal<boolean> {
    return this.state.isUserInteracting.asReadonly();
  }

  get currentTimeSec(): Signal<number> {
    return this.state.currentTimeSec.asReadonly();
  }

  get minPlayableSectionDuration(): Signal<number> {
    return this.state.minPlayableSectionDuration.asReadonly();
  }

  get playableSections(): Signal<VideoEditor.PlayableSection[]> {
    return this.state.playableSections.asReadonly();
  }

  get savedPlayableSections(): Signal<VideoEditor.PlayableSection[]> {
    return this.state.savedPlayableSections.asReadonly();
  }

  get isPreviewMode(): Signal<boolean> {
    return this.state.isPreviewMode.asReadonly();
  }

  private state: {[key in keyof VideoState]: WritableSignal<VideoState[key]>} = this.getInitialState();

  constructor() {}

  initializeState(initialVideoState: Partial<VideoState>): void {
    this.state.playableSections.set(initialVideoState.playableSections ?? this.state.playableSections());
    this.state.seekingVideoUrl.set(initialVideoState.seekingVideoUrl ?? this.state.seekingVideoUrl());
    this.state.duration.set(initialVideoState.duration ?? this.state.duration());
    this.state.pixelPerSecond.set(initialVideoState.pixelPerSecond ?? this.state.pixelPerSecond());
    this.state.isUserInteracting.set(initialVideoState.isUserInteracting ?? this.state.isUserInteracting());
    this.state.currentTimeSec.set(initialVideoState.currentTimeSec ?? this.state.currentTimeSec());
    this.state.minPlayableSectionDuration.set(
      initialVideoState.minPlayableSectionDuration ?? this.state.minPlayableSectionDuration()
    );
    this.state.savedPlayableSections.set(initialVideoState.savedPlayableSections ?? this.state.savedPlayableSections());
    this.state.isPreviewMode.set(initialVideoState.isPreviewMode ?? this.state.isPreviewMode());
  }

  updateState<T extends keyof VideoState>(key: T, value: VideoState[T]): void {
    this.state[key].set(value);
  }

  private getInitialState(): {[key in keyof VideoState]: WritableSignal<VideoState[key]>} {
    return {
      seekingVideoUrl: signal(''),
      duration: signal(0),
      pixelPerSecond: signal(1),
      isUserInteracting: signal(false),
      currentTimeSec: signal(0),
      minPlayableSectionDuration: signal(30),
      playableSections: signal<VideoEditor.PlayableSection[]>([], {equal: isEqual}),
      savedPlayableSections: signal<VideoEditor.PlayableSection[]>([], {equal: isEqual}),
      isPreviewMode: signal(false),
    };
  }
}

// eslint-disable-next-line @kc/kc-shared-type-location
type VideoState = {
  playableSections: VideoEditor.PlayableSection[];
  seekingVideoUrl: string;
  duration: number;
  pixelPerSecond: number; // cattus.nets(2025.04.15): 1보다는 큰 값이 되어야 구간 설정을 더 표현하기에 용이함. 2~4 구간이라고하면 4.000001은 선택이 불가한데, ppr 가 1일경우 이를 화면에 나타내기가 불가능힘.
  isUserInteracting: boolean;
  currentTimeSec: number;
  minPlayableSectionDuration: number;
  savedPlayableSections: VideoEditor.PlayableSection[];
  isPreviewMode: boolean;
};
