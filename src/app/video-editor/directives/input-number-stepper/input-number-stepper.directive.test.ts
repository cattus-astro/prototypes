import {render, RenderResult} from '@testing-library/angular';
import {InputNumberStepperDirective} from './input-number-stepper.directive';

describe(InputNumberStepperDirective.name, () => {
  let view: RenderResult<any>;

  beforeEach(async () => {
    view = await render(`<input type="number" inputNumberStepper [lowerBound]="0" [upperBound]="10">`, {
      imports: [InputNumberStepperDirective],
    });
  });

  it('should increase the value when ArrowUp is pressed', () => {
    const event = new KeyboardEvent('keydown', {code: 'ArrowUp'});

    const inputElement = view.fixture.nativeElement.querySelector('input');

    inputElement.dispatchEvent(event);

    expect(inputElement.value).toBe('1');
  });

  it('should decrease the value when ArrowDown is pressed', () => {
    const event = new KeyboardEvent('keydown', {code: 'ArrowDown'});
    const inputElement = view.fixture.nativeElement.querySelector('input');

    inputElement.value = '3';

    inputElement.dispatchEvent(event);

    expect(inputElement.value).toBe('2');
  });

  it('should not decrease the value when the value is already at the lower bound', () => {
    const event = new KeyboardEvent('keydown', {code: 'ArrowDown'});

    const inputElement = view.fixture.nativeElement.querySelector('input');

    inputElement.value = '0';

    inputElement.dispatchEvent(event);

    expect(inputElement.value).toBe('0');
  });

  it('should not increase the value when the value is already at the upper bound', () => {
    const event = new KeyboardEvent('keydown', {code: 'ArrowUp'});

    const inputElement = view.fixture.nativeElement.querySelector('input');

    inputElement.value = '10';

    inputElement.dispatchEvent(event);

    expect(inputElement.value).toBe('10');
  });
});
