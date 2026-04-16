import {
  AfterViewInit,
  Component,
  effect,
  ElementRef,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
  ViewChild,
} from '@angular/core';
import {isEqual, isNil} from 'lodash-es';
import {CanvasService} from '../../services/canvas.service';
import {Subscription} from 'rxjs';
import {VideoEventService} from '../../services/video-event.service';
import {WheelService} from '../../services/wheel.service';

@Component({
  selector: 'timeline-scroll',
  templateUrl: './timeline-scroll.component.html',
  standalone: true,
})
export class TimelineScrollComponent implements AfterViewInit, OnDestroy {
  @ViewChild('timelineScrollCanvas') private timelineScrollCanvas?: ElementRef<HTMLCanvasElement>;

  duration = input.required<number>();
  baseCoordinatesX = input.required<number>();
  sidePadding = input.required<number>();
  pixelPerSecond = input.required<number>();
  timelineContainer = input.required<HTMLDivElement>();
  timelineHeaderWidth = input.required<number>();
  playableSections = input.required<VideoEditor.PlayableSection[]>();
  scrollWidth = input.required<number>();
  borderRadius = input<number>(0);

  changeBaseCoordinatesX = output<number>();

  private baseCoordinatesXBoundary = signal<VideoEditor.Boundary>({left: 0, right: 0}, {equal: isEqual});

  private mouseDownedPageX = 0;
  private isScrollBarHover = false;
  private isScrollBarClicked = false;
  private prevPixelPerSecond = -1;

  private scrollToTimeSecSubscription: Subscription | null = null;

  private readonly RADIUS = 4;

  constructor(
    private canvasService: CanvasService,
    private wheelService: WheelService,
    private videoEventService: VideoEventService
  ) {
    this.subscribeRecalcBoundary();
    this.subscribeRenderLoop();
    this.resetTimelineContainerListeners();
    this.subscribeScrollToTimeSec();
  }

  ngAfterViewInit(): void {
    this.initCanvas();
    this.drawScrollSection();
    this.drawScrollHandle();
    this.recalculateXBoundary();
    this.wheelToFirstPlayableSection();

    this.timelineScrollCanvas?.nativeElement.addEventListener('mousedown', this.onScrollBarMouseDown);
  }

  ngOnDestroy(): void {
    this.timelineScrollCanvas?.nativeElement.removeEventListener('mousedown', this.onScrollBarMouseDown);

    document.removeEventListener('mousemove', this.onScrollBarMouseMove);
    document.removeEventListener('mouseup', this.onScrollBarMouseUp);

    this.timelineContainer().removeEventListener('wheel', this.onWheel);
    this.scrollToTimeSecSubscription?.unsubscribe();
  }

  wheelToTimeSec(timeSec: number, gapPx: number): void {
    const pixelPerSecond = untracked(this.pixelPerSecond);
    const sidePadding = untracked(this.sidePadding);
    const baseCoordinatesXBoundary = untracked(this.baseCoordinatesXBoundary);

    const newBaseCoordinatesX = Math.min(
      Math.max(0, timeSec * pixelPerSecond + sidePadding - gapPx),
      baseCoordinatesXBoundary.right
    );

    this.changeBaseCoordinatesX.emit(newBaseCoordinatesX);
  }

  protected onMouseMove(event: MouseEvent): void {
    this.isScrollBarHover = this.isCursorOnScrollBar(event) || this.isScrollBarClicked;
    this.drawScroll();
  }

  protected onMouseLeave(): void {
    if (this.isScrollBarClicked) {
      return;
    }

    this.isScrollBarHover = false;
    this.drawScroll();
  }

  protected onScrollBarMouseDown = (event: MouseEvent): void => {
    this.isScrollBarClicked = true;
    this.isScrollBarHover = true;
    this.drawScroll();

    if (this.isCursorOnScrollBar(event)) {
      this.timelineScrollCanvas?.nativeElement.removeEventListener('mousedown', this.onScrollBarMouseDown);

      this.mouseDownedPageX = event.pageX - this.getHandleXPos();

      document.addEventListener('mousemove', this.onScrollBarMouseMove);
      document.addEventListener('mouseup', this.onScrollBarMouseUp);
    } else {
      this.moveScrollHandle(event);
    }
  };

  protected onScrollBarMouseMove = (event: MouseEvent): void => {
    const adjustedCoordinatesX = this.calcBaseCoordinatesX(event.pageX - this.mouseDownedPageX);

    this.changeBaseCoordinatesX.emit(adjustedCoordinatesX);
  };

  protected onScrollBarMouseUp = (event: MouseEvent): void => {
    this.isScrollBarClicked = false;
    this.isScrollBarHover = this.isCursorOnScrollBar(event);
    this.drawScroll();

    this.timelineScrollCanvas?.nativeElement.addEventListener('mousedown', this.onScrollBarMouseDown);

    document.removeEventListener('mousemove', this.onScrollBarMouseMove);
    document.removeEventListener('mouseup', this.onScrollBarMouseUp);
  };

  private isCursorOnScrollBar(event: MouseEvent): boolean {
    const timelineScrollCanvas = this.timelineScrollCanvas?.nativeElement;

    if (isNil(timelineScrollCanvas)) {
      return false;
    }

    const {offsetX, offsetY} = event;
    const handleWidth = this.getHandleWidth();
    const handleX = this.getHandleXPos();

    return offsetX >= handleX && offsetX <= handleX + handleWidth && offsetY <= 2 * this.RADIUS;
  }

  private moveScrollHandle(event: MouseEvent): void {
    const timelineScrollCanvas = this.timelineScrollCanvas?.nativeElement;

    if (isNil(timelineScrollCanvas)) {
      return;
    }

    const handleWidth = this.getHandleWidth();
    const handleX = this.getHandleXPos();
    const offsetX = event.offsetX;
    const isLeft = offsetX < handleX;
    const isRight = offsetX > handleX + handleWidth;
    const PADDING = Math.min(25, handleWidth / 2);
    const newHandleXPos = isLeft ? offsetX - PADDING : isRight ? offsetX - handleWidth + PADDING : handleX;

    const adjustedCoordinatesX = this.calcBaseCoordinatesX(newHandleXPos);

    this.changeBaseCoordinatesX.emit(adjustedCoordinatesX);
  }

  private calcBaseCoordinatesX(handleXPos: number): number {
    const timelineScrollCanvas = this.timelineScrollCanvas?.nativeElement;

    if (isNil(timelineScrollCanvas)) {
      return 0;
    }

    const newBaseCoordinatesX =
      (handleXPos * (this.duration() * this.pixelPerSecond() + this.sidePadding() * 2)) /
      timelineScrollCanvas.offsetWidth;
    const adjustedCoordinatesX = Math.max(
      this.baseCoordinatesXBoundary().left,
      Math.min(newBaseCoordinatesX, this.baseCoordinatesXBoundary().right)
    );

    return adjustedCoordinatesX;
  }

  private drawScroll(): void {
    this.drawScrollSection();
    this.drawScrollHandle();
  }

  private drawScrollSection(): void {
    const timelineScrollCanvas = this.timelineScrollCanvas?.nativeElement;
    const timelineScrollCtx = timelineScrollCanvas?.getContext('2d');

    if (isNil(timelineScrollCanvas) || isNil(timelineScrollCtx)) {
      return;
    }

    const radius = untracked(this.borderRadius);

    timelineScrollCtx.clearRect(0, 0, timelineScrollCanvas.width, timelineScrollCanvas.height);

    timelineScrollCtx.fillStyle = '#F4F4F4';

    timelineScrollCtx.beginPath();
    timelineScrollCtx.arc(radius, radius, radius, Math.PI / 2, (3 / 2) * Math.PI);
    timelineScrollCtx.rect(radius, 0, timelineScrollCanvas.width - radius * 2, timelineScrollCanvas.height);
    timelineScrollCtx.arc(timelineScrollCanvas.width - radius, radius, radius, (3 / 2) * Math.PI, Math.PI / 2);
    timelineScrollCtx.fill();
  }

  private drawScrollHandle(): void {
    const timelineScrollCanvas = this.timelineScrollCanvas?.nativeElement;
    const timelineScrollCtx = timelineScrollCanvas?.getContext('2d');

    if (isNil(timelineScrollCanvas) || isNil(timelineScrollCtx)) {
      return;
    }

    const handleWidth = this.getHandleWidth();
    const x = this.getHandleXPos();

    timelineScrollCtx.beginPath();
    timelineScrollCtx.fillStyle = this.isScrollBarHover ? '#A7A7AB' : '#CBCCD2';

    timelineScrollCtx.arc(x + this.RADIUS, this.RADIUS, this.RADIUS, Math.PI / 2, (3 / 2) * Math.PI);
    timelineScrollCtx.rect(x + this.RADIUS, 0, handleWidth - 2 * this.RADIUS, 2 * this.RADIUS);
    timelineScrollCtx.arc(x + handleWidth - this.RADIUS, this.RADIUS, this.RADIUS, (3 / 2) * Math.PI, Math.PI / 2);
    timelineScrollCtx.fill();
  }

  private initCanvas(): void {
    const timelineScrollCanvas = this.timelineScrollCanvas?.nativeElement;
    const timelineScrollCtx = timelineScrollCanvas?.getContext('2d');

    if (!timelineScrollCanvas || !timelineScrollCtx) {
      return;
    }

    this.canvasService.syncCanvasResolution(timelineScrollCanvas, 2);
    this.canvasService.syncCanvasSize(timelineScrollCanvas);
  }

  private getHandleXPos(): number {
    const x = this.getScrollSectionPixelRatio() * this.baseCoordinatesX();

    return x;
  }

  private getHandleWidth(): number {
    const timelineScrollCanvas = this.timelineScrollCanvas?.nativeElement;

    if (isNil(timelineScrollCanvas)) {
      return 0;
    }

    const handleWidth = this.getScrollSectionPixelRatio() * timelineScrollCanvas.offsetWidth;

    return handleWidth;
  }

  private getScrollSectionPixelRatio(): number {
    const timelineScrollCanvas = this.timelineScrollCanvas?.nativeElement;

    if (isNil(timelineScrollCanvas)) {
      return 0;
    }

    return timelineScrollCanvas.offsetWidth / (this.duration() * this.pixelPerSecond() + this.sidePadding() * 2);
  }

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();

    const newBaseCoordinatesX = this.wheelService.calculateCoordinates(
      e,
      this.baseCoordinatesX(),
      this.baseCoordinatesXBoundary()
    );

    this.changeBaseCoordinatesX.emit(newBaseCoordinatesX);
  };

  private recalculateXBoundary(): void {
    if (isNil(this.timelineContainer)) {
      return;
    }

    const duration = untracked(this.duration);
    const pixelPerSecond = untracked(this.pixelPerSecond);
    const scrollWidth = untracked(this.scrollWidth);
    const sidePadding = untracked(this.sidePadding);
    const prevBaseCoordinatesX = untracked(this.baseCoordinatesX);

    const right = Math.floor(duration * pixelPerSecond - scrollWidth + sidePadding * 2);

    this.baseCoordinatesXBoundary.set({
      left: 0,
      right: right < 0 ? duration : right,
    });

    const centerTimeSecAtPrevScale = (Math.max(0, prevBaseCoordinatesX) + scrollWidth / 2) / this.prevPixelPerSecond;
    const newScrollPosition = centerTimeSecAtPrevScale * pixelPerSecond - scrollWidth / 2;
    const clampedScrollPosition = Math.max(0, Math.min(newScrollPosition, this.baseCoordinatesXBoundary().right));

    this.changeBaseCoordinatesX.emit(clampedScrollPosition);
  }

  private wheelToFirstPlayableSection(): void {
    const WHEEL_GAP = 200;
    const firstPlayableSection = untracked(this.playableSections)[0];

    if (!isNil(firstPlayableSection)) {
      this.wheelToTimeSec(firstPlayableSection.startTimeSec, WHEEL_GAP);
    }
  }

  private subscribeRecalcBoundary(): void {
    effect(
      () => {
        if (this.prevPixelPerSecond === -1) {
          this.prevPixelPerSecond = this.pixelPerSecond();
        }

        if (this.pixelPerSecond() > 0) {
          this.recalculateXBoundary();
          this.prevPixelPerSecond = this.pixelPerSecond();
        }
      },
      {allowSignalWrites: true}
    );
  }

  private subscribeRenderLoop(): void {
    effect(() => {
      if (this.baseCoordinatesX() >= 0 || this.pixelPerSecond() > 0) {
        this.drawScroll();
      }
    });
  }

  private resetTimelineContainerListeners(): void {
    effect(() => {
      this.timelineContainer().removeEventListener('wheel', this.onWheel);
      this.timelineContainer().addEventListener('wheel', this.onWheel, {passive: false});
    });
  }

  private getCurrentViewportTimeRange(): VideoEditor.Section {
    const duration = untracked(this.duration);
    const pixelPerSecond = untracked(this.pixelPerSecond);
    const sidePadding = untracked(this.sidePadding);
    const baseCoordinatesX = untracked(this.baseCoordinatesX);
    const timelineHeaderWidth = untracked(this.timelineHeaderWidth);

    const result: VideoEditor.Section = {startTimeSec: 0, endTimeSec: duration};
    const startPixel = Math.max(0, baseCoordinatesX - sidePadding);

    result.startTimeSec = startPixel / this.pixelPerSecond();
    result.endTimeSec = Math.min(duration, (baseCoordinatesX - sidePadding + timelineHeaderWidth) / pixelPerSecond);

    return result;
  }

  private scrollToTimeSec(timeSec: number): void {
    const {startTimeSec, endTimeSec} = this.getCurrentViewportTimeRange();
    const THRESHOLD_SEC = 10 / untracked(this.pixelPerSecond);
    const isOutOfViewport = timeSec < startTimeSec + THRESHOLD_SEC || timeSec > endTimeSec - THRESHOLD_SEC;

    if (isOutOfViewport) {
      this.wheelToTimeSec(timeSec, Math.floor((this.timelineContainer().offsetWidth ?? 0) / 2));
    }
  }

  private subscribeScrollToTimeSec(): void {
    this.scrollToTimeSecSubscription = this.videoEventService.scrollToTimeSec$.subscribe(({timeSec}) => {
      this.scrollToTimeSec(timeSec);
    });
  }
}
