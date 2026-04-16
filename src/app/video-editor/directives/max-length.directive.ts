import {Directive, HostListener, Input} from '@angular/core';
import {isEmpty, toString} from 'lodash-es';

@Directive({
  selector: '[libMaxLength]',
  standalone: true,
})
export class MaxLengthDirective {
  @Input('libMaxLength')
  maxLength = 0;

  @HostListener('input', ['$event'])
  onInput(event: Event): void {
    const inputElement = event.target as HTMLInputElement;

    if (isEmpty(inputElement.value)) {
      return;
    }

    inputElement.value = toString(inputElement.value).slice(0, this.maxLength);
  }
}
