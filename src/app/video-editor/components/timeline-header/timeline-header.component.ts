import {afterRenderEffect, AfterViewInit, Component, ElementRef, input, untracked, viewChild} from '@angular/core';
import {isNil} from 'lodash-es';
import {Duration} from 'luxon';
import {CanvasService} from '../../services/canvas.service';

@Component({
  selector: 'timeline-header',
  templateUrl: './timeline-header.component.html',
  standalone: true,
})
export class TimelineHeaderComponent implements AfterViewInit {
  get offsetWidth(): number {
    return this.timelineHeaderCanvas()?.nativeElement.offsetWidth ?? 0;
  }

  baseCoordinatesX = input.required<number>();
  sidePadding = input.required<number>();
  duration = input.required<number>();
  pixelPerSecond = input.required<number>();
  headerWidth = input.required<number>();
  headerHeight = input.required<number>();

  private timelineHeaderCanvas = viewChild<ElementRef<HTMLCanvasElement>>('timelineHeaderCanvas');

  private readonly UNINITIALIZED_BASE_COORDINATES_X = -1;

  constructor(private canvasService: CanvasService) {
    afterRenderEffect(() => {
      this.pixelPerSecond();

      if (this.baseCoordinatesX() > this.UNINITIALIZED_BASE_COORDINATES_X) {
        this.drawTimelineHeader();
      }
    });
  }

  ngAfterViewInit(): void {
    this.initCanvas();
    this.drawTimelineHeader();
  }

  private drawTimelineHeader(): void {
    const pixelPerSecond = untracked(this.pixelPerSecond);

    const timelineHeaderCanvas = untracked(this.timelineHeaderCanvas)?.nativeElement;
    const timelineHeaderCtx = timelineHeaderCanvas?.getContext('2d');

    if (isNil(timelineHeaderCanvas) || isNil(timelineHeaderCtx)) {
      return;
    }

    this.clearHeader();

    const {major, minor, labelConfig} = this.getTickConfig(pixelPerSecond);

    if (pixelPerSecond > 1) {
      this.drawMiddleLine(timelineHeaderCtx);
    }

    this.drawTicks(timelineHeaderCtx, minor);
    this.drawTicks(timelineHeaderCtx, major);
    this.drawLabels(timelineHeaderCtx, labelConfig);
  }

  private drawLabels(
    timelineHeaderCtx: CanvasRenderingContext2D,
    labelConfig: {
      maxXPos: number;
      tickUnit: number;
      textPadding: {x: number; y: number};
      textAlignThreshold: number;
    }
  ): void {
    const sidePadding = untracked(this.sidePadding);
    const baseCoordinatesX = untracked(this.baseCoordinatesX);
    const duration = untracked(this.duration);
    const pixelPerSecond = untracked(this.pixelPerSecond);

    const {maxXPos, tickUnit, textPadding, textAlignThreshold} = labelConfig;

    let labelXPos = sidePadding - (baseCoordinatesX % tickUnit);

    this.setTextStyle(timelineHeaderCtx);
    timelineHeaderCtx.textBaseline = 'top';

    while (labelXPos <= maxXPos) {
      const majorIsLastTick = baseCoordinatesX + labelXPos + textAlignThreshold >= duration * pixelPerSecond;
      const textPaddingX = majorIsLastTick ? -textPadding.x : +textPadding.x;
      const tickTime = (baseCoordinatesX - sidePadding + labelXPos) / pixelPerSecond;

      timelineHeaderCtx.textAlign = majorIsLastTick ? 'right' : 'left';
      timelineHeaderCtx.fillText(this.getTickText(tickTime), labelXPos + textPaddingX, textPadding.y);

      labelXPos += tickUnit;
    }
  }

  private drawMiddleLine(timelineHeaderCtx: CanvasRenderingContext2D): void {
    const lineTopMargin = 8;
    const lineWidth = 1;
    const lineWidthGap = lineWidth / 2;

    timelineHeaderCtx.strokeStyle = '#EBEFEF';
    timelineHeaderCtx.lineWidth = lineWidth;

    timelineHeaderCtx.beginPath();
    timelineHeaderCtx.moveTo(0, lineTopMargin - lineWidthGap);
    timelineHeaderCtx.lineTo(this.headerWidth(), lineTopMargin - lineWidthGap);
    timelineHeaderCtx.stroke();
    timelineHeaderCtx.closePath();
  }

  private drawTicks(timelineHeaderCtx: CanvasRenderingContext2D, config: VideoEditor.TickConfig): void {
    const sidePadding = untracked(this.sidePadding);
    const baseCoordinatesX = untracked(this.baseCoordinatesX);

    const {maxXPos, tickUnit, tickLength, tickYPos} = config;
    const CANVAS_GAP = 0.5;

    let tickXPos = sidePadding - (baseCoordinatesX % tickUnit);

    timelineHeaderCtx.strokeStyle = config.tickStyle;

    if (tickXPos < 0) {
      tickXPos += tickUnit;
    }

    while (tickXPos <= maxXPos) {
      timelineHeaderCtx.beginPath();
      timelineHeaderCtx.moveTo(tickXPos + CANVAS_GAP, tickYPos ?? 0);
      timelineHeaderCtx.lineTo(tickXPos + CANVAS_GAP, (tickYPos ?? 0) + tickLength);
      timelineHeaderCtx.stroke();
      timelineHeaderCtx.closePath();

      tickXPos += tickUnit;
    }
  }

  private getTickConfig(pixelPerSecond: number): {
    major: VideoEditor.TickConfig;
    minor: VideoEditor.TickConfig;
    labelConfig: VideoEditor.LabelConfig;
  } {
    const sidePadding = untracked(this.sidePadding);
    const baseCoordinatesX = untracked(this.baseCoordinatesX);
    const duration = untracked(this.duration);
    const headerWidth = untracked(this.headerWidth);

    const MAX_X_POS = Math.min(duration * pixelPerSecond + sidePadding - baseCoordinatesX, headerWidth);

    switch (pixelPerSecond) {
      case 1:
        return {
          major: {maxXPos: MAX_X_POS, tickUnit: 60 * 5, tickLength: 31, tickStyle: '#CDCDCD'},
          minor: {maxXPos: MAX_X_POS, tickUnit: 60, tickLength: 7, tickStyle: '#CDCDCD'},
          labelConfig: {
            maxXPos: MAX_X_POS + 60,
            tickUnit: 60 * 5,
            textPadding: {x: 6, y: 16},
            textAlignThreshold: 60,
          },
        };
      case 2:
        return {
          major: {maxXPos: MAX_X_POS, tickUnit: 5 * 60 * pixelPerSecond, tickLength: 32, tickStyle: '#CDCDCD'},
          minor: {maxXPos: MAX_X_POS, tickUnit: 60 * pixelPerSecond, tickLength: 8, tickStyle: '#EBEFEF'},
          labelConfig: {
            maxXPos: MAX_X_POS + 5 * 60 * pixelPerSecond,
            tickUnit: 5 * 60 * pixelPerSecond,
            textPadding: {x: 6, y: 18},
            textAlignThreshold: 30,
          },
        };
      case 4:
        return {
          major: {maxXPos: MAX_X_POS, tickUnit: 60 * pixelPerSecond, tickLength: 34, tickStyle: '#CDCDCD'},
          minor: {maxXPos: MAX_X_POS, tickUnit: 10 * pixelPerSecond, tickLength: 8, tickStyle: '#EBEFEF', tickYPos: 8},
          labelConfig: {
            maxXPos: MAX_X_POS + 60 * pixelPerSecond,
            tickUnit: 60 * pixelPerSecond,
            textPadding: {x: 6, y: 18},
            textAlignThreshold: 30,
          },
        };
      default:
        return {
          major: {maxXPos: 0, tickUnit: 0, tickLength: 0, tickStyle: '#000'},
          minor: {maxXPos: 0, tickUnit: 0, tickLength: 0, tickStyle: '#000'},
          labelConfig: {maxXPos: 0, tickUnit: 0, textPadding: {x: 0, y: 0}, textAlignThreshold: 0},
        };
    }
  }

  private initCanvas(): void {
    const timelineHeaderCanvas = untracked(this.timelineHeaderCanvas);

    if (isNil(timelineHeaderCanvas)) {
      return;
    }

    this.canvasService.syncCanvasSize(timelineHeaderCanvas.nativeElement);
    this.canvasService.syncCanvasResolution(timelineHeaderCanvas.nativeElement, 2);
  }

  private getTickText(seconds: number): string {
    return Duration.fromObject({seconds}).toFormat('hh:mm:ss');
  }

  private setTextStyle(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#666666';
    ctx.font = `400 13px/15.51px Helvetica Neue, Arial, Apple SD Gothic Neo, Malgun Gothic, 맑은 고딕, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.letterSpacing = '0px';
  }

  private clearHeader(): void {
    const timelineHeaderCanvas = untracked(this.timelineHeaderCanvas)?.nativeElement;
    const timelineHeaderCtx = timelineHeaderCanvas?.getContext('2d');

    if (isNil(timelineHeaderCanvas) || isNil(timelineHeaderCtx)) {
      return;
    }

    timelineHeaderCtx.clearRect(0, 0, timelineHeaderCanvas.width, timelineHeaderCanvas.height);
  }
}
