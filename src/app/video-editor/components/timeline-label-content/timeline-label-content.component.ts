import {
  afterRenderEffect,
  Component,
  ElementRef,
  HostListener,
  input,
  OnDestroy,
  output,
  Renderer2,
  untracked,
  viewChild,
} from '@angular/core';
import {every, find, isNil, some} from 'lodash-es';
import {CanvasService} from '../../services/canvas.service';

@Component({
  selector: 'timeline-label-content',
  templateUrl: './timeline-label-content.component.html',
  styleUrls: ['./timeline-label-content.component.css'],
  standalone: true,
})
export class TimelineLabelContentComponent implements OnDestroy {
  @HostListener('window:resize')
  @HostListener('window:scroll')
  syncLabelRailLeft(): void {
    this.updateLabelRailBoundingRect();
  }

  protected labelRail = viewChild<ElementRef<HTMLCanvasElement>>('labelRail');
  protected wrapper = viewChild<ElementRef<HTMLDivElement>>('wrapper');

  baseCoordinatesX = input.required<number>();
  sidePadding = input.required<number>();
  labelContents = input.required<VideoEditor.TimelineLabelContent[]>();
  pixelPerSecond = input.required<number>();
  currentSliderType = input.required<VideoEditor.SliderType>();

  clickLabel = output<VideoEditor.TimelineLabelContent>();

  private labelRailBoundingClientRect: DOMRect | null = null;
  private readonly TEXT_SIDE_PADDING = 4;

  constructor(
    private canvasService: CanvasService,
    private renderer: Renderer2
  ) {
    this.initCanvas();
    this.subscribeDrawLoop();

    afterRenderEffect(() => {
      this.updateLabelRailBoundingRect();
    });
  }

  ngOnDestroy(): void {
    this.renderer.setStyle(document.body, 'cursor', 'default');

    this.wrapper()?.nativeElement.removeEventListener('pointerup', this.onPointerUp);
  }

  protected onLeaveCanvas(_event: PointerEvent): void {
    if (this.currentSliderType() !== 'none') {
      return;
    }

    this.setCursor('default');
  }

  protected recalcCursor(event: PointerEvent): void {
    if (this.currentSliderType() !== 'none') {
      return;
    }

    this.setCursor(
      some(this.labelContents(), labelContent => this.isInLabel(event, labelContent)) ? 'pointer' : 'default'
    );
  }

  protected onPointerDown(_event: PointerEvent): void {
    if (every(this.labelContents(), labelContent => !this.isInLabel(_event, labelContent))) {
      return;
    }

    this.wrapper()?.nativeElement.addEventListener('pointerup', this.onPointerUp);
  }

  private onPointerUp = (event: PointerEvent): void => {
    const currentLabel = this.getHoverLabel(event);

    if (isNil(currentLabel)) {
      return;
    }

    event.stopPropagation(); // cattus.nets(2025.04.16): 타임라인 클릭 이벤트가 발생하지 않도록 전파 중단.
    this.wrapper()?.nativeElement.removeEventListener('pointerup', this.onPointerUp);
    this.clickLabel.emit(currentLabel);
  };

  private setCursor(cursor: string): void {
    this.renderer.setStyle(document.body, 'cursor', cursor);
  }

  private isInLabel(event: PointerEvent, labelContent: VideoEditor.TimelineLabelContent): boolean {
    if (isNil(this.labelRailBoundingClientRect)) {
      return false;
    }

    const {left, top, height} = this.labelRailBoundingClientRect;

    const pointerXPos = event.clientX - left;
    const pointerYPos = event.clientY - top;
    const labelWidth = this.getLabelWidth(labelContent);
    const labelXPos = this.getLabelXPos(labelContent);

    return (
      pointerXPos >= labelXPos && pointerXPos <= labelXPos + labelWidth && pointerYPos >= 0 && pointerYPos <= height
    );
  }

  private initCanvas(): void {
    afterRenderEffect(() => {
      const labelRail = this.labelRail();

      if (isNil(labelRail)) {
        return;
      }

      this.canvasService.syncCanvasSize(labelRail.nativeElement);
      this.canvasService.syncCanvasResolution(labelRail.nativeElement);
    });
  }

  private subscribeDrawLoop(): void {
    afterRenderEffect(() => {
      if (isNil(this.labelContents()) || isNil(this.baseCoordinatesX())) {
        return;
      }

      this.drawLabelContent();
    });
  }

  private drawLabelContent(): void {
    const labelRail = this.labelRail();
    const labelRailCtx = labelRail?.nativeElement.getContext('2d');

    if (isNil(labelRail) || isNil(labelRailCtx)) {
      return;
    }

    labelRailCtx.clearRect(0, 0, labelRail.nativeElement.offsetWidth, labelRail.nativeElement.offsetHeight);

    this.labelContents().forEach(labelContent => {
      if (!this.checkLabelDisplay(labelContent)) {
        return;
      }

      this.drawLabelRect(labelContent);
      this.drawLabelText(labelContent);
    });
  }

  private getEllipsizedText(labelContent: VideoEditor.TimelineLabelContent, maxWidth: number): string {
    const labelRail = untracked(this.labelRail);
    const labelRailCtx = labelRail?.nativeElement.getContext('2d');

    if (isNil(labelRail) || isNil(labelRailCtx)) {
      return labelContent.text;
    }

    const ellipsis = '...';
    const ellipsisWidth = Math.floor(labelRailCtx.measureText(ellipsis).width);

    if (maxWidth < ellipsisWidth + this.TEXT_SIDE_PADDING * 2) {
      return '';
    }

    let result = '';
    let i = 0;

    for (i; i < labelContent.text.length; i++) {
      const char = labelContent.text[i];

      if (labelRailCtx.measureText(result + char).width + this.TEXT_SIDE_PADDING * 2 > maxWidth) {
        break;
      }

      result += char;
    }

    if (i !== labelContent.text.length) {
      for (let j = labelContent.text.length; j > 0; j--) {
        const textWidth = Math.floor(
          labelRailCtx.measureText(result).width + this.TEXT_SIDE_PADDING * 2 + ellipsisWidth
        );

        if (textWidth <= maxWidth) {
          result += ellipsis;

          break;
        }

        result = result.slice(0, -1);
      }
    }

    return result;
  }

  private drawLabelRect(labelContent: VideoEditor.TimelineLabelContent): void {
    const labelRail = untracked(this.labelRail);
    const labelRailCtx = labelRail?.nativeElement.getContext('2d');

    if (isNil(labelRail) || isNil(labelRailCtx)) {
      return;
    }

    let xPos = this.getLabelXPos(labelContent);
    const LABEL_WIDTH = this.getLabelWidth(labelContent);
    const LABEL_HEIGHT = labelRail.nativeElement.offsetHeight;

    const BORDER_RADIUS = 4;

    labelRailCtx.beginPath();
    labelRailCtx.fillStyle = '#595959';
    labelRailCtx.moveTo(xPos, BORDER_RADIUS);
    labelRailCtx.arcTo(xPos, 0, xPos + LABEL_WIDTH, 0, BORDER_RADIUS);
    xPos += LABEL_WIDTH;

    labelRailCtx.lineTo(xPos - BORDER_RADIUS, 0);
    labelRailCtx.arcTo(xPos, 0, xPos, BORDER_RADIUS, BORDER_RADIUS);
    labelRailCtx.lineTo(xPos, LABEL_HEIGHT - BORDER_RADIUS * 2);
    labelRailCtx.arcTo(xPos, LABEL_HEIGHT, xPos - BORDER_RADIUS, LABEL_HEIGHT, BORDER_RADIUS);

    xPos -= LABEL_WIDTH;
    labelRailCtx.lineTo(xPos + BORDER_RADIUS, LABEL_HEIGHT);
    labelRailCtx.arcTo(xPos, LABEL_HEIGHT, xPos, LABEL_HEIGHT - BORDER_RADIUS, BORDER_RADIUS);
    labelRailCtx.lineTo(xPos, BORDER_RADIUS);

    labelRailCtx.fill();
    labelRailCtx.closePath();
  }

  private drawLabelText(labelContent: VideoEditor.TimelineLabelContent): void {
    const labelRail = untracked(this.labelRail);
    const labelRailCtx = labelRail?.nativeElement.getContext('2d');
    const LABEL_WIDTH = this.getLabelWidth(labelContent);

    if (isNil(labelRail) || isNil(labelRailCtx)) {
      return;
    }

    const ellipsizedText = this.getEllipsizedText(labelContent, LABEL_WIDTH);
    const hasEllipsis = labelContent.text !== ellipsizedText;
    const TEXT_SIDE_PADDING = hasEllipsis ? this.TEXT_SIDE_PADDING : this.TEXT_SIDE_PADDING + 2;
    const xPos = this.getLabelXPos(labelContent);

    labelRailCtx.font = `400 13px 'Helvetica Neue','Arial','Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif`;
    labelRailCtx.fillStyle = 'white';
    labelRailCtx.textBaseline = 'middle';
    labelRailCtx.textAlign = 'left';
    labelRailCtx.fillText(
      ellipsizedText,
      xPos + TEXT_SIDE_PADDING,
      Math.floor(labelRail.nativeElement.offsetHeight / 2)
    );
    labelRailCtx.closePath();
  }

  private checkLabelDisplay(labelContent: VideoEditor.TimelineLabelContent): boolean {
    const labelRail = untracked(this.labelRail);

    if (isNil(labelRail)) {
      return false;
    }

    const xPos = this.getLabelXPos(labelContent);
    const labelWidth = this.getLabelWidth(labelContent);

    if (labelWidth <= 0) {
      return false;
    }

    return (xPos < 0 && xPos + labelWidth >= 0) || (xPos > 0 && xPos < labelRail.nativeElement.offsetWidth);
  }

  private getLabelXPos(labelContent: VideoEditor.TimelineLabelContent): number {
    const {from} = labelContent;

    return from * this.pixelPerSecond() + this.sidePadding() - this.baseCoordinatesX();
  }

  private getLabelWidth(labelContent: VideoEditor.TimelineLabelContent): number {
    return (labelContent.to - labelContent.from) * untracked(this.pixelPerSecond);
  }

  private updateLabelRailBoundingRect(): void {
    const labelRail = untracked(this.labelRail);

    if (isNil(labelRail)) {
      return;
    }

    this.labelRailBoundingClientRect = labelRail.nativeElement.getBoundingClientRect();
  }

  private getHoverLabel(event: PointerEvent): VideoEditor.TimelineLabelContent | null {
    const currentLabel = find(this.labelContents(), labelContent => this.isInLabel(event, labelContent));

    if (isNil(currentLabel)) {
      return null;
    }

    return currentLabel;
  }
}
