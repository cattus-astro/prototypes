import {Directive, ElementRef, HostListener, input, Renderer2} from '@angular/core';
import {toNumber} from 'lodash-es';

@Directive({
  selector: '[inputNumberStepper]',
  standalone: true,
})
export class InputNumberStepperDirective {
  @HostListener('keydown', ['$event'])
  protected onKeyDown(event: KeyboardEvent): void {
    const {code} = event;
    const usingCode = ['ArrowUp', 'ArrowDown'];

    if (!usingCode.includes(code)) {
      return;
    }

    event.preventDefault();

    this.changeNumber(code === 'ArrowUp' ? 'up' : 'down');
  }

  lowerBound = input<number>(0);
  upperBound = input.required<number>();

  constructor(
    private el: ElementRef,
    private renderer: Renderer2
  ) {}

  private changeNumber(direction: 'up' | 'down'): void {
    const inputEl = this.el.nativeElement as HTMLInputElement;
    let value = toNumber(inputEl.value);

    if (direction === 'up') {
      value = Math.min(value + 1, this.upperBound());
    } else {
      value = Math.max(value - 1, this.lowerBound());
    }

    this.renderer.setProperty(inputEl, 'value', value);
    inputEl.dispatchEvent(new Event('input'));
  }
}
