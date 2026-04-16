import {
  afterRenderEffect,
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  input,
  untracked,
  ViewChild,
} from '@angular/core';
import {UntilDestroy, untilDestroyed} from '@ngneat/until-destroy';
import {get, isEmpty, isInteger, isNil, some, union} from 'lodash-es';
import {CanvasService} from '../../services/canvas.service';
import {concatMap, filter, fromEvent, of, Subject, take, timer} from 'rxjs';
import {PlayableTimeService} from '../../services/playable-time.service';

type Loading = null;
const isLoading = null;

@UntilDestroy()
@Component({
  selector: 'thumbnail-rail',
  templateUrl: './thumbnail-rail.component.html',
  standalone: true,
})
export class ThumbnailRailComponent implements AfterViewInit {
  @ViewChild('thumbnailRail') private thumbnailRail?: ElementRef<HTMLCanvasElement>;
  @ViewChild('thumbnailVideo') private forThumbnail?: ElementRef<HTMLVideoElement>;

  baseCoordinatesX = input.required<number>();
  playableSections = input.required<VideoEditor.PlayableSection[]>();
  duration = input.required<number>();
  sidePadding = input.required<number>();
  seekingVideoUrl = input.required<string>();
  pixelPerSecond = input.required<number>();
  topPadding = input.required<number>();
  height = input.required<number>();
  railWidth = input.required<number>();
  preloadPixelPerSecond = input<number>();

  private afterThumbnailVideoLoaded$ = new Subject<void>();
  private thumbnails: {[second: number]: HTMLImageElement | Loading | undefined} = {};
  private thumbnailJobs: number[] = [];
  private lastThumbnailPosition = computed(() => {
    if (this.duration() <= 0 || this.pixelPerSecond() <= 0) {
      return -1;
    }

    return Math.floor(this.duration() / (this.THUMBNAIL_WIDTH / this.pixelPerSecond()));
  });

  private readonly THUMBNAIL_WIDTH = 32;
  private readonly THUMBNAIL_HEIGHT = 56;
  private readonly BORDER_RADIUS = 8;

  constructor(
    private canvasSerivce: CanvasService,
    private playableTimeService: PlayableTimeService
  ) {
    afterRenderEffect(() => {
      if (!isEmpty(this.seekingVideoUrl())) {
        this.loadThumbnailVideo(this.seekingVideoUrl());
      }
    });

    afterRenderEffect(() => {
      if (this.pixelPerSecond() > 0 || this.baseCoordinatesX() >= 0 || this.playableSections().length > 0) {
        this.render();
      }
    });

    this.afterThumbnailVideoLoaded$.pipe(take(1), untilDestroyed(this)).subscribe(() => {
      if (isNil(this.thumbnailRail)) {
        return;
      }

      this.initThumbnailExtractor();
    });
  }

  ngAfterViewInit(): void {
    this.initCanvas();
    this.initOnloadedVideo();
  }

  private render(): void {
    const pixelPerSecond = untracked(this.pixelPerSecond);
    const firstVisibleThumbnailTime = this.getFirstVisibleThumbnailTime(pixelPerSecond);
    const lastVisibileThumbnailTime = this.getLastVisibleThumbnailTime(pixelPerSecond);

    this.clearThumbnailRail();

    let currentTime = firstVisibleThumbnailTime;
    let firstShotTime = -1;
    const thumbnailTimeSec = this.THUMBNAIL_WIDTH / pixelPerSecond;

    while (currentTime <= lastVisibileThumbnailTime) {
      const thumbnailSec = this.getThumbnailSec(currentTime);
      const thumbnail = get(this.thumbnails, thumbnailSec, undefined);
      const hasThumbnail = !isNil(thumbnail);

      this.drawThumbnail(currentTime);

      if (!hasThumbnail && thumbnail !== isLoading) {
        this.mergeThumbnailJobs([thumbnailSec]);

        firstShotTime = firstShotTime === -1 ? currentTime : firstShotTime;
      }

      currentTime += thumbnailTimeSec;
    }

    // eslint-disable-next-line compat/compat
    requestAnimationFrame(() => {
      if (!isNil(this.forThumbnail) && firstShotTime >= 0) {
        this.setForThumbnailCurrentTime(firstShotTime);
      }
    });
  }

  private initThumbnailExtractor(): void {
    if (isNil(this.forThumbnail) || isNil(this.forThumbnail?.nativeElement)) {
      return;
    }

    const DELAY = 10;
    const renderCheckTimer$ = timer(DELAY, DELAY).pipe(
      filter(() => this.isRenderedWith2d()),
      take(1)
    );

    fromEvent(this.forThumbnail.nativeElement, 'seeked')
      .pipe(
        concatMap(() => (this.isRenderedWith2d() ? of(undefined) : renderCheckTimer$)),
        untilDestroyed(this)
      )
      .subscribe(() => {
        this.extractThumbnail();
      });

    if (this.thumbnailJobs.length > 0) {
      this.setForThumbnailCurrentTime(this.shiftThumbnailJobTimeSec());
    }
  }

  private extractThumbnail(): void {
    const forThumbnail = this.forThumbnail?.nativeElement;
    const thumbnailSec = this.getThumbnailSec(forThumbnail?.currentTime ?? 0);

    if (isNil(forThumbnail) || thumbnailSec > this.duration()) {
      return;
    }

    const canvas = document.createElement('canvas');

    canvas.width = forThumbnail.videoWidth;
    canvas.height = forThumbnail.videoHeight;

    const ctx = canvas.getContext('2d');

    ctx?.drawImage(forThumbnail, 0, 0, canvas.width, canvas.height);

    const image = new Image();
    const currentTime = forThumbnail.currentTime;

    image.addEventListener('load', () => {
      this.thumbnails[thumbnailSec] = image;

      // cattus.nets(2025.07.01): 추출 작업 자체는 중복작업이 없기 때문에, 같은 시간에 두 번 그리는 경우는 없다. ex) PPS가 4일 경우 8 16 24 32 초에 추출을 시도하고 만약 16, 32 가 PPS 2일 때 추출작업을 했다면 이미 이미지 상태가 변경되어 추출시도하지않고, 추출 시도 작업 큐에 있었다면 중복에서 삽입이 되지 않기때문에 문제가 되지 않는다.
      const onlyExtract = currentTime % (this.THUMBNAIL_WIDTH / this.pixelPerSecond()) !== 0;

      if (!this.isOverViewport(currentTime) && !onlyExtract) {
        this.drawThumbnail(currentTime);
      }
    });

    image.src = canvas.toDataURL('image/png');
    this.thumbnails[thumbnailSec] = isLoading;

    if (this.thumbnailJobs.length > 0) {
      requestAnimationFrame(() => {
        this.setForThumbnailCurrentTime(this.shiftThumbnailJobTimeSec());
      });
    } else {
      const pixelPerSecond =
        this.isAllThumbnailsLoaded() && !isNil(this.preloadPixelPerSecond())
          ? (untracked(this.preloadPixelPerSecond) ?? untracked(this.pixelPerSecond))
          : untracked(this.pixelPerSecond);

      this.extractRemainingThumbnails(pixelPerSecond);
    }
  }

  private clearThumbnailRail(): void {
    this.thumbnailRail?.nativeElement
      .getContext('2d')
      ?.clearRect(0, 0, this.thumbnailRail.nativeElement.width, this.thumbnailRail.nativeElement.height);
  }

  private initCanvas(): void {
    const thumbnailRail = this.thumbnailRail?.nativeElement;

    if (isNil(thumbnailRail)) {
      return;
    }

    this.canvasSerivce.syncCanvasSize(thumbnailRail);
  }

  private drawThumbnail(currentTime: number): void {
    const thumbnailRail = this.thumbnailRail?.nativeElement;
    const thumbnailRailCtx = thumbnailRail?.getContext('2d');

    if (isNil(thumbnailRailCtx) || isNil(thumbnailRail)) {
      return;
    }

    if (this.isOverViewport(currentTime)) {
      return;
    }

    const thumbnailSec = this.getThumbnailSec(currentTime);
    const thumbnailPosition = this.getThumbnailPosition(currentTime);
    const x =
      this.getThumbnailPosition(currentTime) * this.THUMBNAIL_WIDTH - this.baseCoordinatesX() + this.sidePadding();
    const y = this.topPadding();
    const isLastThumbnailPlace = thumbnailPosition >= this.lastThumbnailPosition();

    const width = isLastThumbnailPlace
      ? Math.floor(this.duration() - currentTime) * this.pixelPerSecond()
      : this.THUMBNAIL_WIDTH;

    thumbnailRailCtx.clearRect(x, y, width, this.THUMBNAIL_HEIGHT);

    if (isNil(this.thumbnails[thumbnailSec])) {
      this.drawSkeletonThumbnail(x, thumbnailPosition, width);

      return;
    }

    thumbnailRailCtx.save();

    this.clipThumbnail(thumbnailRailCtx, x, y, width, thumbnailPosition);
    thumbnailRailCtx.drawImage(this.thumbnails[thumbnailSec], x, y, this.THUMBNAIL_WIDTH, this.THUMBNAIL_HEIGHT);
    this.dimUnplayableSection(x, width, thumbnailRailCtx);

    thumbnailRailCtx.restore();
  }

  private dimUnplayableSection(x: number, width: number, thumbnailRailCtx: CanvasRenderingContext2D): void {
    const thumbnailSection: VideoEditor.Section = {
      startTimeSec: this.pixelToSec(x - this.sidePadding() + this.baseCoordinatesX()),
      endTimeSec: this.pixelToSec(x + width - this.sidePadding() + this.baseCoordinatesX()),
    };
    const intersection = this.playableTimeService.findIntersection(this.playableSections(), thumbnailSection);
    const nonPlayableSections = this.playableTimeService.subtractSection(thumbnailSection, intersection);

    for (const section of nonPlayableSections) {
      const sectionStartTimePixel =
        section.startTimeSec * this.pixelPerSecond() - this.baseCoordinatesX() + this.sidePadding();
      const sectionEndTimePixel =
        section.endTimeSec * this.pixelPerSecond() - this.baseCoordinatesX() + this.sidePadding();
      const sectionWidth = sectionEndTimePixel - sectionStartTimePixel;

      thumbnailRailCtx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      thumbnailRailCtx.fillRect(sectionStartTimePixel, this.topPadding(), sectionWidth, this.THUMBNAIL_HEIGHT);
    }

    thumbnailRailCtx.fillStyle = '';
  }

  // cattus.nets(2024.11.22): thumbnailXPos 와 thumbnailYPos 는 좌상단 좌표.
  private drawSkeletonThumbnail(thumbnailXPos: number, thumbnailPosition: number, thumbnailWidth: number): void {
    const thumbnailRail = this.thumbnailRail?.nativeElement;
    const thumbnailRailCtx = thumbnailRail?.getContext('2d');
    const thumbnailYPos = this.topPadding();

    if (isNil(thumbnailRailCtx) || isNil(thumbnailRail)) {
      return;
    }

    thumbnailRailCtx.save();

    this.clipThumbnail(thumbnailRailCtx, thumbnailXPos, thumbnailYPos, thumbnailWidth, thumbnailPosition);
    thumbnailRailCtx.fillStyle = '#DDDDDD';
    thumbnailRailCtx.fillRect(thumbnailXPos, this.topPadding(), thumbnailWidth - 1, this.THUMBNAIL_HEIGHT);
    this.fillSkeletonMargin(thumbnailRailCtx, thumbnailXPos, thumbnailWidth, thumbnailPosition);

    thumbnailRailCtx.restore();
  }

  private fillSkeletonMargin(
    thumbnailRailCtx: CanvasRenderingContext2D,
    thumbnailXPos: number,
    thumbnailWidth: number,
    thumbnailPosition: number
  ): void {
    const isInPlayableSection = some(this.playableSections(), playableSection => {
      const thumbnailEndTimeSec = this.pixelToSec(thumbnailPosition * this.THUMBNAIL_WIDTH + thumbnailWidth);

      return playableSection.startTimeSec <= thumbnailEndTimeSec && playableSection.endTimeSec >= thumbnailEndTimeSec;
    });

    if (isInPlayableSection) {
      thumbnailRailCtx.strokeStyle = '#5884E0';
      thumbnailRailCtx.beginPath();
      thumbnailRailCtx.moveTo(thumbnailXPos + 0.5 + thumbnailWidth - 1, this.topPadding());
      thumbnailRailCtx.lineTo(thumbnailXPos + 0.5 + thumbnailWidth - 1, this.topPadding() + this.THUMBNAIL_HEIGHT);
      thumbnailRailCtx.stroke();
      thumbnailRailCtx.closePath();
    }
  }

  /**
   * @param thumbnailWidth - 캔버스에 그려야하는 썸네일의 너비. thumbnailWidth <= this.THUMBNAIL_WIDTH
   */
  private clipThumbnail(
    thumbnailRailCtx: CanvasRenderingContext2D,
    thumbnailXPos: number,
    thumbnailYPos: number,
    thumbnailWidth: number,
    thumbnailPosition: number
  ): void {
    const lastThumbnailWidth =
      this.duration() * this.pixelPerSecond() - this.lastThumbnailPosition() * this.THUMBNAIL_WIDTH;
    const needToWideClip =
      thumbnailPosition >= this.lastThumbnailPosition() - 1 && lastThumbnailWidth < this.BORDER_RADIUS;

    if (thumbnailPosition === 0) {
      this.clipFirstThumbnail(thumbnailRailCtx, thumbnailXPos, thumbnailYPos, this.THUMBNAIL_WIDTH);
    } else if (
      (thumbnailPosition === this.lastThumbnailPosition() - 1 && needToWideClip) ||
      thumbnailPosition === this.lastThumbnailPosition()
    ) {
      const xToClip = needToWideClip ? this.getThumbnailXPos(this.lastThumbnailPosition() - 1) : thumbnailXPos;
      const widthToClip = needToWideClip ? this.THUMBNAIL_WIDTH + lastThumbnailWidth : thumbnailWidth;

      this.clipLastThumbnail(thumbnailRailCtx, xToClip, thumbnailYPos, widthToClip);
    }
  }

  private clipLastThumbnail(
    thumbnailRailCtx: CanvasRenderingContext2D,
    thumbnailXPos: number,
    thumbnailYPos: number,
    thumbnailWidth: number
  ): void {
    thumbnailRailCtx.beginPath();
    thumbnailRailCtx.moveTo(thumbnailXPos, thumbnailYPos);
    thumbnailRailCtx.lineTo(thumbnailXPos + thumbnailWidth - this.BORDER_RADIUS, thumbnailYPos);
    thumbnailRailCtx.arcTo(
      thumbnailXPos + thumbnailWidth,
      thumbnailYPos,
      thumbnailXPos + thumbnailWidth,
      thumbnailYPos + this.BORDER_RADIUS,
      this.BORDER_RADIUS
    );
    thumbnailRailCtx.lineTo(thumbnailXPos + thumbnailWidth, thumbnailYPos + this.THUMBNAIL_HEIGHT - this.BORDER_RADIUS);
    thumbnailRailCtx.arcTo(
      thumbnailXPos + thumbnailWidth,
      thumbnailYPos + this.THUMBNAIL_HEIGHT,
      thumbnailXPos + thumbnailWidth - this.BORDER_RADIUS,
      thumbnailYPos + this.THUMBNAIL_HEIGHT,
      this.BORDER_RADIUS
    );
    thumbnailRailCtx.lineTo(thumbnailXPos, thumbnailYPos + this.THUMBNAIL_HEIGHT);
    thumbnailRailCtx.closePath();
    thumbnailRailCtx.clip();
  }

  private clipFirstThumbnail(
    thumbnailRailCtx: CanvasRenderingContext2D,
    thumbnailXPos: number,
    thumbnailYPos: number,
    thumbnailWidth: number
  ): void {
    thumbnailRailCtx.beginPath();
    thumbnailRailCtx.moveTo(thumbnailXPos, thumbnailYPos + this.BORDER_RADIUS);
    thumbnailRailCtx.arcTo(
      thumbnailXPos,
      thumbnailYPos,
      thumbnailXPos + this.BORDER_RADIUS,
      thumbnailYPos,
      this.BORDER_RADIUS
    );
    thumbnailRailCtx.lineTo(thumbnailXPos + thumbnailWidth, thumbnailYPos);
    thumbnailRailCtx.lineTo(thumbnailXPos + thumbnailWidth, thumbnailYPos + this.THUMBNAIL_HEIGHT);
    thumbnailRailCtx.lineTo(thumbnailXPos + this.BORDER_RADIUS, thumbnailYPos + this.THUMBNAIL_HEIGHT);
    thumbnailRailCtx.arcTo(
      thumbnailXPos,
      thumbnailYPos + this.THUMBNAIL_HEIGHT,
      thumbnailXPos,
      thumbnailYPos - this.BORDER_RADIUS,
      this.BORDER_RADIUS
    );
    thumbnailRailCtx.closePath();
    thumbnailRailCtx.clip();
  }

  private loadThumbnailVideo(videoUrl: string): void {
    if (isNil(this.forThumbnail)) {
      return;
    }

    this.forThumbnail.nativeElement.src = videoUrl;
  }

  private initOnloadedVideo(): void {
    if (isNil(this.forThumbnail)) {
      return;
    }

    const forThumbnail = this.forThumbnail.nativeElement;

    forThumbnail.addEventListener('loadeddata', () => {
      const SCALE = 2;

      forThumbnail.width = forThumbnail.videoWidth * SCALE;
      forThumbnail.height = forThumbnail.videoHeight * SCALE;

      this.afterThumbnailVideoLoaded$.next();
    });
  }

  private extractRemainingThumbnails(pixelPerSecond: number): void {
    const remainThumbnailJobs = [];
    const thumbnailTimeSec = this.THUMBNAIL_WIDTH / pixelPerSecond;

    let currentTimeSec = this.getFirstVisibleThumbnailTime(pixelPerSecond) - thumbnailTimeSec;

    while (remainThumbnailJobs.length <= 5 && currentTimeSec >= 0) {
      const thumbnailSec = this.getThumbnailSec(currentTimeSec);

      if (isNil(this.thumbnails[thumbnailSec]) && this.thumbnails[thumbnailSec] !== isLoading) {
        remainThumbnailJobs.push(thumbnailSec);
      }

      currentTimeSec -= thumbnailTimeSec;
    }

    // cattus.nets(2025.04.23): 현재 배율보다 로드할 배율이 클 경우, 현재 그려져 있는 구간 사이에도 썸네일이 추가로 필요하기 때문
    currentTimeSec =
      untracked(this.pixelPerSecond) < pixelPerSecond
        ? this.getFirstVisibleThumbnailTime(pixelPerSecond)
        : this.getLastVisibleThumbnailTime(pixelPerSecond);

    while (remainThumbnailJobs.length <= 10 && currentTimeSec < Math.floor(this.duration())) {
      const thumbnailSec = this.getThumbnailSec(currentTimeSec);

      if (isNil(this.thumbnails[thumbnailSec]) && this.thumbnails[thumbnailSec] !== isLoading) {
        remainThumbnailJobs.push(thumbnailSec);
      }

      currentTimeSec += thumbnailTimeSec;
    }

    if (remainThumbnailJobs.length > 0 && !isNil(this.forThumbnail)) {
      this.mergeThumbnailJobs(remainThumbnailJobs);
      this.setForThumbnailCurrentTime(this.shiftThumbnailJobTimeSec());
    }
  }

  private isOverViewport(currentTimeSec: number): boolean {
    return (
      currentTimeSec * this.pixelPerSecond() + this.sidePadding() + this.THUMBNAIL_WIDTH <= this.baseCoordinatesX() ||
      currentTimeSec * this.pixelPerSecond() + this.sidePadding() >=
        this.baseCoordinatesX() + (this.thumbnailRail?.nativeElement.width ?? 0)
    );
  }

  private getFirstVisibleThumbnailTime(pixelPerSecond: number): number {
    const startPixel =
      Math.max(
        this.sidePadding(),
        this.baseCoordinatesX() - ((this.baseCoordinatesX() - this.sidePadding()) % this.THUMBNAIL_WIDTH)
      ) - this.sidePadding();

    return startPixel / pixelPerSecond;
  }

  private getLastVisibleThumbnailTime(pixelPerSecond: number): number {
    const visibleEndPixel =
      this.baseCoordinatesX() + (this.thumbnailRail?.nativeElement.offsetWidth ?? 0) - this.sidePadding();
    const durationPixel = Math.floor(this.duration()) * pixelPerSecond;

    const dividedValue = Math.min(durationPixel, visibleEndPixel) / this.THUMBNAIL_WIDTH;
    const lastThumbnailPixel = (Math.floor(dividedValue) - (isInteger(dividedValue) ? 1 : 0)) * this.THUMBNAIL_WIDTH;

    return lastThumbnailPixel / pixelPerSecond;
  }

  private shiftThumbnailJobTimeSec(): number {
    return this.thumbnailJobs.shift() ?? 0;
  }

  private getThumbnailSec(seconds: number): number {
    return Math.floor(seconds);
  }

  private getThumbnailPosition(seconds: number): number {
    return Math.floor((seconds * this.pixelPerSecond()) / this.THUMBNAIL_WIDTH);
  }

  private pixelToSec(pixels: number): number {
    return pixels / this.pixelPerSecond();
  }

  private getThumbnailXPos(thumbnailPosition: number): number {
    return thumbnailPosition * this.THUMBNAIL_WIDTH - this.baseCoordinatesX() + this.sidePadding();
  }

  private isRenderedWith2d(): boolean {
    const forThumbnail = this.forThumbnail?.nativeElement;

    if (isNil(forThumbnail)) {
      return false;
    }

    const canvas = document.createElement('canvas');

    canvas.width = forThumbnail.videoWidth;
    canvas.height = forThumbnail.videoHeight;

    const ctx = canvas.getContext('2d');

    if (isNil(ctx)) {
      return false;
    }

    ctx.drawImage(forThumbnail, 0, 0, canvas.width, canvas.height);

    // cattus.nets(2024.12.12): 꼭지점을 샘플링하여 샘플링된 값이 모두 0 이면 빈 이미지로 판단.
    const samplePoints = [
      {x: 0, y: 0},
      {x: canvas.width - 1, y: 0},
      {x: 0, y: canvas.height - 1},
      {x: canvas.width - 1, y: canvas.height - 1},
    ];

    for (const point of samplePoints) {
      const {x, y} = point;
      const pixel = ctx.getImageData(x, y, 1, 1).data;

      const [r, g, b, a] = pixel;

      // cattus.nets(2024.12.12): 샘플링된 값이 모두 0 이 아니면 이미지가 그려진 것으로 판단. 이는 mp4 파일에서만 가능한 분기.
      // mp4 는 알파채널을 포함하지 않기 때문에, 알파채널의 값은 255(불투명) 으로 나오는 것이 일반적이다.
      if (r !== 0 || g !== 0 || b !== 0 || a !== 0) {
        return true;
      }
    }

    return false;
  }

  private setForThumbnailCurrentTime(currentTime: number): void {
    if (isNil(this.forThumbnail)) {
      return;
    }

    const video = this.forThumbnail.nativeElement;
    const duration = Math.min(Math.floor(video.duration), this.duration());

    if (currentTime >= duration) {
      return;
    }

    // cattus.nets(2025.05.19): 영상의 트랜스코딩 문제인지, duration 이 실제 영상의 duration 과 다를 경우 발생하는 이슈에 대한 방어처리
    //  currentTime 이 duration 근처에 도달했을 경우 연속 두 번 호출하지않으면 시간이 변경되지 않는 이슈가 있다.
    // ex) https://kdnv-skb-cbt-g1.play.kakao.com/s-kakao-shopping/vod/svhh9620zss45oy9wo9etf8pj/mp4/mp4/seeking.mp4?orisa-token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ2aWQiOiJzdmhoOTYyMHpzczQ1b3k5d285ZXRmOHBqIiwidGlkIjoiNGFjZmFmMWRjMmExMGRkNDZhNjUyMGExZTJlOTg4YTgiLCJzaWQiOiJrYWthby1zaG9wcGluZyIsInB4LXBhdGgiOiIvcy1rYWthby1zaG9wcGluZy92b2Qvc3ZoaDk2MjB6c3M0NW95OXdvOWV0Zjhwai9tcDQvbXA0L3NlZWtpbmcubXA0IiwiZXhwIjoxNzQ3NjYwMjE1LCJpYXQiOjE3NDc2NDk0MTV9.MCxwfnEHMairOmu8hRlRlVMGfXXp1vXGe3TZopCXqro
    video.currentTime = currentTime;
    video.currentTime = currentTime;
  }

  private isAllThumbnailsLoaded(): boolean {
    const startSec = 0;
    const thumbnailTimeSec = this.THUMBNAIL_WIDTH / this.pixelPerSecond();
    const endSec = this.lastThumbnailPosition() * thumbnailTimeSec;

    if (this.thumbnailJobs.length > 0) {
      return false;
    }

    // cattus.nets(2025.05.27): 마지막 프레임은 사용되지 않는다.
    for (let sec = startSec; sec < endSec; sec += thumbnailTimeSec) {
      if (this.thumbnails[sec] !== isLoading && isNil(this.thumbnails[sec])) {
        return false;
      }
    }

    return true;
  }

  private mergeThumbnailJobs(newJobs: number[]): void {
    this.thumbnailJobs = union(this.thumbnailJobs, newJobs);
  }
}
