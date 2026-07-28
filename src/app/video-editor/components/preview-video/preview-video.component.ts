/* eslint-disable compat/compat */
import {CommonModule} from '@angular/common';
import {
  afterRenderEffect,
  AfterViewInit,
  Component,
  computed,
  effect,
  ElementRef,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
  ViewChild,
} from '@angular/core';
import {UntilDestroy, untilDestroyed} from '@ngneat/until-destroy';
import {isEmpty, isNil, isNumber} from 'lodash-es';
import {debounceTime, Subject, Subscription, tap} from 'rxjs';
import {PlayableTimeService} from '../../services/playable-time.service';
import {VideoEventService} from '../../services/video-event.service';
import {VideoStateService} from '../../services/video-state.service';

@UntilDestroy()
@Component({
  selector: 'preview-video',
  templateUrl: './preview-video.component.html',
  standalone: true,
  imports: [CommonModule],
})
export class PreviewVideoComponent implements AfterViewInit, OnDestroy {
  @ViewChild('video') private video?: ElementRef<HTMLVideoElement>;
  @ViewChild('pointer') private pointer?: ElementRef<HTMLDivElement>;
  @ViewChild('seekingBar') private seekingBar?: ElementRef<HTMLDivElement>;

  get paused(): boolean {
    return this.video?.nativeElement?.paused ?? true;
  }

  get duration(): number {
    return this.video?.nativeElement?.duration ?? 0;
  }

  get muted(): boolean {
    return this.video?.nativeElement?.muted ?? true;
  }

  src = input<string>('');

  clickControls = output<{
    type: 'play' | 'pause' | 'mute' | 'unmute' | 'jump-next' | 'jump-prev';
  }>();

  loadError = output<void>();

  protected progress = signal(0);
  protected progressWidth = computed(() => `${this.progress()}%`);

  private previousVideoPaused = signal<null | boolean>(null);
  private clickSecsJump$ = new Subject<number>();

  private seekingBarLeft = 0;
  private seekingBarWidth = 0;
  private isHandling = false;

  private videoEventSubscriptions: Subscription[] = [];

  private readonly DEBOUNCE_TIME = 150;

  constructor(
    private playableTimeService: PlayableTimeService,
    private videoEventService: VideoEventService,
    private videoState: VideoStateService
  ) {
    this.subscribeSecsJump();
    this.subscribeVideoEvent();
    this.subscribeSrc();
    this.subscribeUpdateCurrentTimeSec();
  }

  ngAfterViewInit(): void {
    this.pointer?.nativeElement.addEventListener('mousedown', this.onPointerMouseDown);
  }

  ngOnDestroy(): void {
    const videoEl = this.video?.nativeElement;

    if (videoEl) {
      videoEl.removeEventListener('timeupdate', this.onTimeUpdate);
      videoEl.removeEventListener('loadedmetadata', this.onLoadedMetadata);
      videoEl.removeEventListener('error', this.onVideoError);
    }

    this.videoEventSubscriptions.forEach(subscription => subscription.unsubscribe());
  }

  protected onClickPlayBtn(): void {
    const videoEl = this.video?.nativeElement;

    if (isNil(videoEl)) {
      return;
    }

    const sections = this.videoState.playableSections();
    const truncatedCurrentTime = Math.floor(videoEl.currentTime);
    const truncatedEndTime = Math.floor(sections[sections.length - 1].endTimeSec);

    if (truncatedCurrentTime >= truncatedEndTime) {
      return;
    }

    this.clickControls.emit({type: videoEl.paused ? 'play' : 'pause'});
    videoEl.paused ? this.play() : this.pause();
  }

  protected toggleMuted(): void {
    const videoEl = this.video?.nativeElement;

    if (isNil(videoEl)) {
      return;
    }

    this.clickControls.emit({type: videoEl.muted ? 'unmute' : 'mute'});
    videoEl.muted = !videoEl.muted;
  }

  protected onClick10SecsJump(gap: number): void {
    this.clickControls.emit({type: gap > 0 ? 'jump-next' : 'jump-prev'});
    this.clickSecsJump$.next(gap);
  }

  protected onMouseDownSeekingBar(e: MouseEvent): void {
    this.onPointerMouseDown();
    this.storeVideoState();

    const seekingBar = this.seekingBar?.nativeElement;

    if (isNil(seekingBar)) {
      return;
    }

    const distance = e.pageX - this.seekingBarLeft;
    let progress = (distance / this.seekingBarWidth) * 100;

    progress = progress < 0 ? 0 : progress > 100 ? 100 : progress;

    this.videoEventService.updateCurrentTimeSec(this.progressToTimeSec(progress));
  }

  protected calcProgress(): number {
    const videoEl = this.video?.nativeElement;
    const sections = this.videoState.playableSections();

    if (isNil(videoEl) || sections.length === 0) {
      return 0;
    }

    return (
      (this.playableTimeService.calcTotalActiveTime(this.videoState.currentTimeSec(), sections) /
        this.playableTimeService.calcTotalActiveTime(sections[sections.length - 1].endTimeSec, sections)) *
      100
    );
  }

  private onPointerMouseDown = (): void => {
    const seekingBar = this.seekingBar?.nativeElement;

    if (isNil(seekingBar)) {
      return;
    }

    const {left, width} = seekingBar.getBoundingClientRect();

    this.seekingBarLeft = left;
    this.seekingBarWidth = width;

    this.isHandling = true;

    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mouseup', this.onMouseUp);
  };

  private onMouseMove = (e: MouseEvent): void => {
    const seekingBar = this.seekingBar?.nativeElement;

    if (isNil(seekingBar)) {
      return;
    }

    const distance = e.pageX - this.seekingBarLeft;
    const progress = (distance / this.seekingBarWidth) * 100;

    this.videoEventService.updateCurrentTimeSec(this.progressToTimeSec(progress));
  };

  private onMouseUp = (): void => {
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mouseup', this.onMouseUp);

    this.isHandling = false;

    const videoEl = this.video?.nativeElement;

    if (isNil(videoEl)) {
      return;
    }

    videoEl.currentTime = this.progressToTimeSec(this.progress());
    this.videoEventService.updateCurrentTimeSec(videoEl.currentTime);
    this.restoreVideoState(true);
  };

  private initPlayer(): void {
    const videoEl = this.video?.nativeElement;

    if (isNil(videoEl) || isEmpty(this.src())) {
      return;
    }

    // 기존 리스너 제거 (src 변경 시 재등록을 위해)
    videoEl.removeEventListener('timeupdate', this.onTimeUpdate);
    videoEl.removeEventListener('loadedmetadata', this.onLoadedMetadata);
    videoEl.removeEventListener('error', this.onVideoError);

    // loadedmetadata만 먼저 등록. timeupdate는 onLoadedMetadata 내에서 등록한다.
    // loadedDuration() → playableSections 초기화가 완료된 후에만 timeupdate가 처리된다.
    videoEl.addEventListener('loadedmetadata', this.onLoadedMetadata);
    videoEl.addEventListener('error', this.onVideoError);

    videoEl.src = this.src();
    videoEl.muted = true;
    videoEl.autoplay = false;
    videoEl.load();
  }

  // cattus.nets(2025.02.21): 플레이어 시간이 외부에서 변경되면 onTimeUpdate 이벤트가 두 번 연속으로 발생함.
  private onTimeUpdate = (): void => {
    const videoEl = this.video?.nativeElement;

    if (isNil(videoEl)) {
      return;
    }

    const sections = this.videoState.playableSections();

    // cattus.nets(2025.03.12): 소수 둘째자리까지 버림
    const truncatedCurrentTime = Math.floor(videoEl.currentTime * 100) / 100;
    const playableTimeSec = this.playableTimeService.calcProximityTimeSec(
      truncatedCurrentTime,
      this.playableTimeService.mergePlayableSections(sections),
      'max'
    );

    const endTimeSec = sections[sections.length - 1].endTimeSec;
    const isVideoEnd = endTimeSec <= playableTimeSec;

    // cattus.nets(2024.12.20): 구간을 벗어났을 경우 재조정을 해주는 분기. 구간의 차이는 1이상이다.
    if (!isVideoEnd && Math.abs(playableTimeSec - videoEl.currentTime) >= 1) {
      videoEl.currentTime = playableTimeSec;

      return;
    }

    if (!isNil(this.previousVideoPaused())) {
      return;
    }

    const naturalPlayableTimeSec = Math.floor(playableTimeSec);

    if (this.videoState.currentTimeSec() !== naturalPlayableTimeSec) {
      this.videoEventService.updateCurrentTimeSec(naturalPlayableTimeSec);
    }

    if (!this.isHandling) {
      this.progress.set(this.calcProgress());
    }

    if (isVideoEnd) {
      videoEl.pause();
    }
  };

  private onLoadedMetadata = (): void => {
    const videoEl = this.video?.nativeElement;

    // src를 seekingVideoUrl로 전달하여 thumbnail-rail에서 사용
    this.videoEventService.updateSeekingVideoUrl(this.src());

    // loadedDuration 내부에서 playableSections가 초기화된 후 timeupdate 등록
    this.videoEventService.loadedDuration(isNumber(videoEl?.duration) ? videoEl?.duration : 0);

    if (videoEl) {
      videoEl.addEventListener('timeupdate', this.onTimeUpdate);
    }
  };

  private onVideoError = (): void => {
    this.loadError.emit();
  };

  private progressToTimeSec(progress: number): number {
    return Math.floor(
      this.playableTimeService.convertActiveSectionTime(
        this.playableTimeService.percentageToSec(progress, this.videoState.playableSections()),
        this.videoState.playableSections()
      )
    );
  }

  private flushStoredState(): void {
    this.previousVideoPaused.set(null);
  }

  private subscribeSecsJump(): void {
    let totalJumpSecs = 0;

    this.clickSecsJump$
      .pipe(
        tap(gap => (totalJumpSecs += gap)),
        debounceTime(this.DEBOUNCE_TIME),
        untilDestroyed(this)
      )
      .subscribe(() => {
        const videoEl = this.video?.nativeElement;

        if (isNil(videoEl)) {
          return;
        }

        const playableTimeSec = this.playableTimeService.sumPlayableTime(
          Math.floor(videoEl.currentTime),
          totalJumpSecs,
          this.videoState.playableSections()
        );

        videoEl.currentTime = playableTimeSec;
        this.videoEventService.updateCurrentTimeSec(playableTimeSec);
        totalJumpSecs = 0;
      });
  }

  private isVideoEnd(): boolean {
    const videoEl = this.video?.nativeElement;
    const sections = this.videoState.playableSections();

    if (isNil(videoEl) || sections.length === 0) {
      return false;
    }

    const endTimeSec = Math.min(sections[sections.length - 1].endTimeSec, videoEl.duration);

    // cattus.nets(2024.11.25): 소수점 아주 작은 차이로 다시 처음부터 재생되는 경우가 있어서 반올림 추가
    return Math.round(videoEl.currentTime) >= Math.round(endTimeSec);
  }

  private play(): void {
    const videoEl = this.video?.nativeElement;

    // cattus.nets(2025.02.03): 이전에 저장된 비디오 상태가 있다는 것은 사용자가 플레이어의 시간을 변경한 경우이다.
    if (!isNil(this.previousVideoPaused()) && videoEl) {
      videoEl.currentTime = this.videoState.currentTimeSec();
    }

    if (this.isVideoEnd()) {
      return;
    }

    videoEl?.play()?.catch(() => {});
    this.flushStoredState();
  }

  private pause(): void {
    const videoEl = this.video?.nativeElement;

    if (!isNil(this.previousVideoPaused()) && videoEl) {
      videoEl.currentTime = this.videoState.currentTimeSec();
    }

    videoEl?.pause();
    this.flushStoredState();
  }

  private storeVideoState(): void {
    if (!isNil(this.previousVideoPaused())) {
      return;
    }

    const videoEl = this.video?.nativeElement;

    this.previousVideoPaused.set(!!videoEl?.paused);
    videoEl?.pause();
  }

  // cattus.nets(2025.02.05): 외부에서 플레이어의 재생시간을 변경할 때에는 storeVideoState 를 호출한 후, currentTime 수정 이후에 restoreVideoState 를 호출하여 플레이어 재생 상태를 복원한다.
  private restoreVideoState(skipUpdate = false): void {
    const videoEl = this.video?.nativeElement;

    if (isNil(videoEl) || isNil(this.previousVideoPaused())) {
      return;
    }

    if (!skipUpdate) {
      videoEl.currentTime = this.videoState.currentTimeSec();
    }

    if (this.previousVideoPaused()) {
      videoEl.pause();
    } else if (!this.previousVideoPaused() && !this.isVideoEnd()) {
      videoEl.play()?.catch(() => {});
    }

    this.flushStoredState();
  }

  private subscribeVideoEvent(): void {
    const videoPlaySubscription = this.videoEventService.videoPlay$.subscribe(() => {
      this.play();
    });

    const videoPauseSubscription = this.videoEventService.videoPause$.subscribe(() => {
      this.pause();
    });

    const videoToggleMutedSubscription = this.videoEventService.videoToggleMuted$.subscribe(() => {
      this.toggleMuted();
    });

    const restoreVideoStateSubscription = this.videoEventService.restoreVideoState$.subscribe(() => {
      this.restoreVideoState();
    });

    const storeVideoStateSubscription = this.videoEventService.storeVideoState$.subscribe(() => {
      this.storeVideoState();
    });

    const toggleVideoPlayStateSubscription = this.videoEventService.toggleVideoPlayState$.subscribe(() => {
      this.paused ? this.play() : this.pause();
    });

    this.videoEventSubscriptions.push(
      videoPlaySubscription,
      videoPauseSubscription,
      videoToggleMutedSubscription,
      restoreVideoStateSubscription,
      storeVideoStateSubscription,
      toggleVideoPlayStateSubscription
    );
  }

  private subscribeSrc(): void {
    afterRenderEffect(() => {
      this.initPlayer();
    });
  }

  private subscribeUpdateCurrentTimeSec(): void {
    effect(
      () => {
        const videoEl = this.video?.nativeElement;
        const previousVideoPaused = untracked(this.previousVideoPaused);
        const currentTimeSec = this.videoState.currentTimeSec();

        if (
          !isNil(videoEl) &&
          !isNil(currentTimeSec) &&
          isNil(previousVideoPaused) &&
          Math.floor(videoEl.currentTime) !== currentTimeSec
        ) {
          videoEl.currentTime = currentTimeSec;
        }

        if (!isNil(currentTimeSec)) {
          this.progress.set(this.calcProgress());
        }
      },
      {
        allowSignalWrites: true,
      }
    );
  }
}
