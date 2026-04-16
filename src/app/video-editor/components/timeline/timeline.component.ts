/* eslint-disable compat/compat */
import {CommonModule} from '@angular/common';
import {
  AfterViewInit,
  Component,
  computed,
  effect,
  ElementRef,
  HostListener,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
  viewChild,
  ViewChild,
} from '@angular/core';
import {UntilDestroy, untilDestroyed} from '@ngneat/until-destroy';
import {get, isNil} from 'lodash-es';
import {animationFrameScheduler, Subscription, timer} from 'rxjs';
import {PlayableTimeService} from '../../services/playable-time.service';
import {VideoEventService} from '../../services/video-event.service';
import {VideoStateService} from '../../services/video-state.service';
import {PlayheadComponent} from '../playhead/playhead.component';
import {SliderControllerComponent} from '../slider-controller/slider-controller.component';
import {ThumbnailRailComponent} from '../thumbnail-rail/thumbnail-rail.component';
import {TimelineHeaderComponent} from '../timeline-header/timeline-header.component';
import {TimelineLabelContentComponent} from '../timeline-label-content/timeline-label-content.component';
import {TimelineScrollComponent} from '../timeline-scroll/timeline-scroll.component';
@UntilDestroy()
@Component({
  selector: 'lib-timeline',
  templateUrl: './timeline.component.html',
  standalone: true,
  imports: [
    CommonModule,

    TimelineHeaderComponent,
    ThumbnailRailComponent,
    SliderControllerComponent,
    PlayheadComponent,
    TimelineScrollComponent,
    TimelineLabelContentComponent,
  ],
})
export class TimelineComponent implements AfterViewInit, OnDestroy {
  @ViewChild(TimelineHeaderComponent) protected timelineHeader?: TimelineHeaderComponent;
  @ViewChild(TimelineScrollComponent) protected timelineScroll?: TimelineScrollComponent;

  @HostListener('window:resize') protected onResizeWindow(): void {
    this.recalculateTimelineRange();
  }

  @HostListener('document:mousemove', ['$event']) protected onMouseMove(event: MouseEvent): void {
    this.lastPageX = event.pageX;
  }

  protected readonly UNINITIALIZED_BASE_COORDINATES_X = -1;

  sidePadding = input.required<number>();
  isFirstEnter = input.required<boolean>();

  timelineConfig = input.required<{
    hasWall: boolean;
    header: {
      width: number;
      height: number;
    };
    scroll: {
      width: number;
      borderRadius?: number;
    };
    thumbnailRail: {
      topPadding: number;
      height: number;
      preloadPixelPerSecond?: number;
    };
    slider?: {
      active: boolean;
    };
  }>();
  playheadPositionOffset = input<number>(0); // cattus.nets(2025.03.24): 마진, 패딩 등으로 좌표에 추가 공간이 필요한 경우 사용
  sliderPositionOffset = input<number>(0); // cattus.nets(2025.03.24): 마진, 패딩 등으로 좌표에 추가 공간이 필요한 경우 사용
  labelConfig = input<{useLabelRail: boolean; contents: VideoEditor.TimelineLabelContent[]}>({
    useLabelRail: false,
    contents: [],
  });
  clickTimeline = output<void>();
  clickLabel = output<void>();

  protected baseCoordinatesX = signal(this.UNINITIALIZED_BASE_COORDINATES_X);
  protected hasScrollBar = computed(() => {
    return (
      this.videoState.duration() > 0 &&
      this.videoState.duration() * this.videoState.pixelPerSecond() >
        (this.timelineContainer()?.nativeElement.offsetWidth ?? 0) - 2 * this.sidePadding()
    );
  });

  protected timelineRange = signal(0);
  protected lowerBound = computed(() => this.timelineContainerLeft() + this.borderWidth);
  protected currentSliderType = signal<VideoEditor.SliderType>('none');
  protected prevPlayableSections = signal<VideoEditor.PlayableSection[]>([]);

  private timelineContainer = viewChild<ElementRef<HTMLDivElement>>('timelineContainer');
  private timelineContainerLeft = signal(0); // pageX 기준
  private cursorScrollSubscription: Subscription | null = null;
  private lastPageX = 0;

  private readonly borderWidth = 1;

  constructor(
    private playableTimeService: PlayableTimeService,
    private videoEventService: VideoEventService,
    protected videoState: VideoStateService
  ) {
    this.initBaseCoordinatesX();
    this.subscribePreviewMode();
  }

  ngAfterViewInit(): void {
    requestAnimationFrame(() => {
      this.recalculateTimelineRange();

      this.timelineContainer()?.nativeElement.addEventListener('pointerdown', this.onPointerDownTimeline);
    });
  }

  ngOnDestroy(): void {
    this.cursorScrollSubscription?.unsubscribe();
    this.cursorScrollSubscription = null;
    this.timelineContainer()?.nativeElement.removeEventListener('pointerdown', this.onPointerDownTimeline);
    this.timelineContainer()?.nativeElement.removeEventListener('pointerup', this.onPointerUpTimeline);
  }

  protected onClickLabel(labelContent: VideoEditor.TimelineLabelContent): void {
    const newTimeSec = labelContent.from;

    if (!this.playableTimeService.isInPlayableSection(newTimeSec, this.videoState.playableSections())) {
      return;
    }

    this.videoEventService.updateCurrentTimeSec(newTimeSec, true);
    requestAnimationFrame(() => {
      this.videoEventService.emitVideoPlay();
    });

    this.clickLabel.emit();
  }

  protected onUpdateCurrentTimeSec(timeSec: number): void {
    this.videoEventService.updateCurrentTimeSec(timeSec);
  }

  protected onSliderMouseDown(sliderType: VideoEditor.SliderType): void {
    this.videoEventService.requestStoreVideoState();
    this.subscribeCursorScroll();

    this.currentSliderType.set(sliderType);
  }

  protected onSliderMouseUp(): void {
    this.videoEventService.requestRestoreVideoState();
    this.cursorScrollSubscription?.unsubscribe();
    this.cursorScrollSubscription = null;

    requestAnimationFrame(() => {
      this.currentSliderType.set('none');
    });
  }

  protected onPlayheadMouseDown(): void {
    this.videoEventService.requestStoreVideoState();
    this.subscribeCursorScroll();
  }

  protected onPlayheadMouseUp(): void {
    this.videoEventService.requestRestoreVideoState();
    this.cursorScrollSubscription?.unsubscribe();
    this.cursorScrollSubscription = null;
  }

  protected onBaseCoordinatesXChange(newBaseCoordinatesX: number): void {
    this.baseCoordinatesX.set(newBaseCoordinatesX);
  }

  protected onPlayableSectionChange(playableSection: VideoEditor.PlayableSection): void {
    const currentTimeSec = this.videoState.currentTimeSec();
    const isInPlayableSection = this.playableTimeService.isInPlayableSection(
      currentTimeSec,
      this.videoState.playableSections()
    );

    if (!isInPlayableSection) {
      this.videoEventService.updateCurrentTimeSec(
        this.currentSliderType() === 'left' ? playableSection.startTimeSec : playableSection.endTimeSec
      );
    }

    this.videoEventService.updateSinglePlayableSection(playableSection);
  }

  private recalculateTimelineRange(): void {
    this.timelineRange.set((this.timelineContainer()?.nativeElement.offsetWidth ?? 0) - 2 * this.borderWidth);
    this.timelineContainerLeft.set(
      (this.timelineContainer()?.nativeElement.getBoundingClientRect().left ?? 0) + window.scrollX
    );
  }

  private fireWheelEvent(deltaX: number): void {
    const wheelEvent = new WheelEvent('wheel', {
      deltaX,
      bubbles: true, // 이벤트가 버블링 되도록 설정
      cancelable: true, // 이벤트를 취소할 수 있도록 설정
    });

    this.timelineContainer()?.nativeElement.dispatchEvent(wheelEvent);
  }

  private subscribeCursorScroll(): void {
    if (!isNil(this.cursorScrollSubscription)) {
      return;
    }

    this.cursorScrollSubscription = timer(0, 0, animationFrameScheduler)
      .pipe(untilDestroyed(this))
      .subscribe(() => {
        const THRESHOLD = 50;
        const MAX_STEP = 21;

        const isLeftOver = this.lastPageX < this.timelineContainerLeft() + THRESHOLD;
        const isRightOver =
          this.lastPageX > this.timelineContainerLeft() + (this.timelineHeader?.offsetWidth ?? 0) - THRESHOLD;

        if (!isLeftOver && !isRightOver) {
          return;
        }

        const deltaX: number = isLeftOver
          ? this.getNormalizedDelta(this.lastPageX - this.timelineContainerLeft() - THRESHOLD, THRESHOLD, MAX_STEP)
          : isRightOver
            ? this.getNormalizedDelta(
                this.lastPageX - this.timelineContainerLeft() - (this.timelineHeader?.offsetWidth ?? 0) + THRESHOLD,
                THRESHOLD,
                MAX_STEP
              )
            : 0;

        if (deltaX === 0) {
          return;
        }

        this.fireWheelEvent(deltaX);
      });
  }

  private getNormalizedDelta(distance: number, threshold: number, maxStep: number): number {
    const normalized = Math.min(Math.abs(distance) / threshold, 1);

    return Math.round(normalized * maxStep) * Math.sign(distance);
  }

  private isExclusiveEvent(targetId: string): boolean {
    return targetId === 'timeline-scroll-canvas' || /handle-/.test(targetId);
  }

  private onPointerDownTimeline = (event: PointerEvent): void => {
    const targetId = get(event, ['target', 'id'], '');

    if (this.isExclusiveEvent(targetId)) {
      return;
    }

    this.timelineContainer()?.nativeElement.addEventListener('pointerup', this.onPointerUpTimeline);
    this.timelineContainer()?.nativeElement.removeEventListener('pointerdown', this.onPointerDownTimeline);
  };

  private onPointerUpTimeline = (event: PointerEvent): void => {
    const targetId = get(event, ['target', 'id'], '');

    if (this.isExclusiveEvent(targetId)) {
      return;
    }

    this.sendTimelineClickEvent();

    const newTimeSec = this.getNewTimeSec(event.pageX);

    if (!this.playableTimeService.isInPlayableSection(newTimeSec, this.videoState.playableSections())) {
      return;
    }

    this.videoEventService.updateCurrentTimeSec(Math.floor(newTimeSec));

    this.timelineContainer()?.nativeElement.addEventListener('pointerdown', this.onPointerDownTimeline);
    this.timelineContainer()?.nativeElement.removeEventListener('pointerup', this.onPointerUpTimeline);
  };

  private sendTimelineClickEvent(): void {
    this.clickTimeline.emit();
  }

  private getNewTimeSec(eventPageX: number): number {
    const startPoint = Math.round(this.timelineContainerLeft() + this.borderWidth);
    const newTimeSec =
      (eventPageX - startPoint + this.baseCoordinatesX() - this.sidePadding()) / this.videoState.pixelPerSecond();

    return newTimeSec;
  }

  private initBaseCoordinatesX(): void {
    effect(
      () => {
        if (!this.hasScrollBar()) {
          this.baseCoordinatesX.set(0);
        }
      },
      {allowSignalWrites: true}
    );
  }

  private subscribePreviewMode(): void {
    effect(
      () => {
        const playableSections = untracked(() => this.videoState.playableSections());
        const duration = untracked(() => this.videoState.duration());
        const prevPlayableSections = untracked(() => [...this.prevPlayableSections()]);

        if (this.videoState.isPreviewMode()) {
          this.videoEventService.updateSinglePlayableSection({
            startTimeSec: 0,
            endTimeSec: duration,
            id: playableSections[0]?.id,
          });

          this.prevPlayableSections.set(playableSections.length > 0 ? playableSections : prevPlayableSections);
        } else if (prevPlayableSections.length > 0) {
          this.videoEventService.updateAllPlayableSections(prevPlayableSections);
        }
      },
      {allowSignalWrites: true}
    );
  }
}
