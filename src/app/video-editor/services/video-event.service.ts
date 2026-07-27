import {effect, Injectable, OnDestroy, untracked} from '@angular/core';
import {UntilDestroy, untilDestroyed} from '@ngneat/until-destroy';
import {animationFrameScheduler, debounceTime, observeOn, Subject, switchMap, takeUntil, tap} from 'rxjs';
import {PlayableTimeService} from './playable-time.service';
import {VideoStateService} from './video-state.service';

@UntilDestroy()
@Injectable()
export class VideoEventService implements OnDestroy {
  private readonly KeyDownDebounceTime = 200;

  // 내부 debounce 처리용
  private pressArrowBtn$$ = new Subject<{timeSec: number; direction: Libs.Direction}>();
  private resetRestoreVideoState$$ = new Subject<void>();
  private restoreVideoStateInternal$$ = new Subject<void>();

  // 컴포넌트 간 통신용 (외부 구독)
  private scrollToTimeSec$$ = new Subject<{timeSec: number}>();
  private videoPlay$$ = new Subject<void>();
  private videoPause$$ = new Subject<void>();
  private videoToggleMuted$$ = new Subject<void>();
  private storeVideoState$$ = new Subject<void>();
  private restoreVideoState$$ = new Subject<void>();
  private toggleVideoPlayState$$ = new Subject<void>();

  readonly scrollToTimeSec$ = this.scrollToTimeSec$$.asObservable();
  readonly videoPlay$ = this.videoPlay$$.asObservable();
  readonly videoPause$ = this.videoPause$$.asObservable();
  readonly videoToggleMuted$ = this.videoToggleMuted$$.asObservable();
  readonly storeVideoState$ = this.storeVideoState$$.asObservable();
  readonly restoreVideoState$ = this.restoreVideoState$$.asObservable();
  readonly toggleVideoPlayState$ = this.toggleVideoPlayState$$.asObservable();

  constructor(
    private state: VideoStateService,
    private playableTimeService: PlayableTimeService
  ) {
    this.preventOverDuration();
    this.subscribeArrowBtnPress();
    this.subscribeResetRestoreVideoState();
  }

  ngOnDestroy(): void {
    this.scrollToTimeSec$$.complete();
    this.videoPlay$$.complete();
    this.videoPause$$.complete();
    this.videoToggleMuted$$.complete();
    this.storeVideoState$$.complete();
    this.restoreVideoState$$.complete();
    this.toggleVideoPlayState$$.complete();
  }

  resetForNewVideo(): void {
    untracked(() => {
      this.state.initializeState({
        duration: 0,
        playableSections: [],
        savedPlayableSections: [],
        currentTimeSec: 0,
        isUserInteracting: false,
        isPreviewMode: false,
        seekingVideoUrl: '',
      });
    });
  }

  loadedDuration(duration: number): void {
    untracked(() => {
      this.state.updateState('duration', duration);

      if (untracked(this.state.playableSections).length === 0) {
        this.state.updateState(
          'playableSections',
          this.playableTimeService.setIdToPlayableSections([{startTimeSec: 0, endTimeSec: Math.floor(duration)}])
        );
      }
      this.state.updateState('savedPlayableSections', untracked(this.state.playableSections).slice());
    });
  }

  updateCurrentTimeSec(timeSec: number, needScroll = false): void {
    untracked(() => {
      this.setCurrentTimeSec(timeSec, needScroll);
    });
  }

  requestStoreVideoState(): void {
    untracked(() => {
      this.state.updateState('isUserInteracting', true);
      this.storeVideoState$$.next();
    });
  }

  requestRestoreVideoState(): void {
    untracked(() => {
      this.state.updateState('isUserInteracting', false);
      this.restoreVideoState$$.next();
    });
  }

  updateSinglePlayableSection(playableSection: VideoEditor.PlayableSection, needCurrentTimeSync = false): void {
    untracked(() => {
      this.state.updateState(
        'playableSections',
        untracked(this.state.playableSections).map(section =>
          section.id === playableSection.id ? playableSection : section
        )
      );

      if (needCurrentTimeSync) {
        this.state.updateState('currentTimeSec', playableSection.startTimeSec);
        this.scrollToTimeSec$$.next({timeSec: playableSection.startTimeSec});
      }
    });
  }

  updateAllPlayableSections(playableSections: VideoEditor.PlayableSection[]): void {
    untracked(() => {
      this.state.updateState('playableSections', playableSections);

      if (playableSections.length > 0) {
        this.setCurrentTimeSec(playableSections[0].startTimeSec, true);
      }
    });
  }

  splitPlayableSection(targetTimeSec: number): void {
    untracked(() => {
      const result = this.playableTimeService.splitPlayableSection(
        untracked(this.state.playableSections),
        targetTimeSec,
        untracked(this.state.minPlayableSectionDuration)
      );

      if (result.length > 0) {
        this.state.updateState('playableSections', result);
      }
    });
  }

  pressMediaControlBtn(code: 'Space' | 'KeyM'): void {
    if (untracked(this.state.isUserInteracting)) {
      return;
    }

    if (code === 'Space') {
      this.toggleVideoPlayState$$.next();
    } else if (code === 'KeyM') {
      this.videoToggleMuted$$.next();
    }
  }

  pressArrowBtn(direction: Libs.Direction, resultTimeSec: number): void {
    if (untracked(this.state.isUserInteracting)) {
      return;
    }

    this.pressArrowBtn$$.next({timeSec: resultTimeSec, direction});
  }

  emitVideoPlay(): void {
    this.videoPlay$$.next();
  }

  emitVideoPause(): void {
    this.videoPause$$.next();
  }

  updateSeekingVideoUrl(url: string): void {
    this.state.updateState('seekingVideoUrl', url);
  }

  updatePixelPerSecond(pixelPerSecond: number): void {
    this.state.updateState('pixelPerSecond', pixelPerSecond);
  }

  updateUserInteracting(isUserInteracting: boolean): void {
    this.state.updateState('isUserInteracting', isUserInteracting);
  }

  updateSavedPlayableSections(playableSections: VideoEditor.PlayableSection[]): void {
    this.state.updateState('savedPlayableSections', playableSections);
  }

  updateIsPreviewMode(isPreviewMode: boolean): void {
    this.state.updateState('isPreviewMode', isPreviewMode);
  }

  private setCurrentTimeSec(timeSec: number, needScroll = false): void {
    const resultTimeSec = this.playableTimeService.calcProximityTimeSec(
      Math.floor(timeSec),
      untracked(this.state.playableSections),
      'close'
    );

    this.state.updateState('currentTimeSec', resultTimeSec);

    if (needScroll) {
      this.scrollToTimeSec$$.next({timeSec: resultTimeSec});
    }
  }

  private subscribeArrowBtnPress(): void {
    this.pressArrowBtn$$
      .pipe(
        tap(() => {
          this.resetRestoreVideoState$$.next();
          this.storeVideoState$$.next();
        }),
        tap(({timeSec}) => {
          this.setCurrentTimeSec(timeSec);
        }),
        untilDestroyed(this)
      )
      .subscribe(() => {
        this.restoreVideoStateInternal$$.next();
      });
  }

  // cattus.nets(2024.11.15): 혹시나 서버에 잘못된 범위가 저장될 경우, 화면이 제대로 그려지지않는것을 방지하기 위해 추가
  private preventOverDuration(): void {
    effect(
      () => {
        if (
          this.playableTimeService.needToCorrectPlayableSections(
            untracked(this.state.duration),
            untracked(this.state.playableSections)
          )
        ) {
          this.playableTimeService.correctSections(
            untracked(this.state.duration),
            untracked(this.state.playableSections)
          );
        }
      },
      {allowSignalWrites: true}
    );
  }

  private subscribeResetRestoreVideoState(): void {
    this.resetRestoreVideoState$$
      .pipe(
        switchMap(() =>
          this.restoreVideoStateInternal$$.pipe(
            debounceTime(this.KeyDownDebounceTime),
            observeOn(animationFrameScheduler),
            takeUntil(this.resetRestoreVideoState$$)
          )
        )
      )
      .subscribe(() => {
        this.restoreVideoState$$.next();
      });
  }
}
