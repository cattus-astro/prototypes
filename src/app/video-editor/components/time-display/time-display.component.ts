import {CommonModule} from '@angular/common';
import {
  Component,
  effect,
  ElementRef,
  forwardRef,
  HostBinding,
  input,
  output,
  signal,
  untracked,
  viewChild,
  WritableSignal,
} from '@angular/core';
import {ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule} from '@angular/forms';
import {UntilDestroy, untilDestroyed} from '@ngneat/until-destroy';
import {isEmpty, isNil, some, toNumber, toString} from 'lodash-es';
import {Duration} from 'luxon';
import {InputNumberStepperDirective} from '../../directives/input-number-stepper/input-number-stepper.directive';
import {MaxLengthDirective} from '../../directives/max-length.directive';
import {DurationPipe} from '../../pipes/duration.pipe';
import {PlayableTimeService} from '../../services/playable-time.service';

@UntilDestroy()
@Component({
  selector: 'time-display',
  templateUrl: './time-display.component.html',
  standalone: true,
  imports: [CommonModule, MaxLengthDirective, InputNumberStepperDirective, DurationPipe, ReactiveFormsModule],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TimeDisplayComponent),
      multi: true,
    },
  ],
})
export class TimeDisplayComponent implements ControlValueAccessor {
  @HostBinding('class')
  cssClass = 'time_control';

  protected inputWrapper = viewChild<ElementRef<HTMLDivElement>>('inputWrapper');
  protected currentTimeSec = new FormControl<number>(0, {nonNullable: true});

  durationSec = input.required<number>();
  playableSections = input.required<VideoEditor.PlayableSection[]>();

  focusTimeDisplay = output<void>();
  focusoutTimeDisplay = output<void>();

  isInvalid = input<boolean>(false);

  clickTimeDisplay = output<void>();

  protected hour = signal<string>('');
  protected minute = signal<string>('');
  protected second = signal<string>('');

  protected maxHour = 0;
  protected maxMinute = 0;
  protected maxSecond = 0;

  constructor(private playableTimeService: PlayableTimeService) {
    this.subsDurationSec();
    this.subsCurrentTimeSecChange();
  }

  propagateChange = (_: number): void => {};
  propagateTouched = (): void => {};

  registerOnChange(fn: (_: number) => void): void {
    this.propagateChange = fn;
  }

  writeValue(currentTimeSec: number): void {
    this.currentTimeSec.setValue(currentTimeSec, {emitEvent: false});

    // cattus.nets(2025.06.16): effect 루프 내에서 값이 변경되는 이슈가 있어서 지연추가.
    requestAnimationFrame(() => {
      this.setCurrentTimeDisplay(currentTimeSec);
    });
  }

  registerOnTouched(fn: () => void): void {
    this.propagateTouched = fn;
  }

  setDisabledState?(isDisabled: boolean): void {
    isDisabled ? this.currentTimeSec.disable() : this.currentTimeSec.enable();
  }

  protected onFocus(event: Event, controller: WritableSignal<string>): void {
    const inputElement = event.target as HTMLInputElement;

    if (isNil(inputElement)) {
      return;
    }

    controller.set('');
    this.focusTimeDisplay.emit();
  }

  protected onBlur(event: Event, type: 'h' | 'm' | 's'): void {
    const inputElement = event.target as HTMLInputElement;

    if (isNil(inputElement)) {
      return;
    }

    const {h, m, s} = this.normalizeTime(this.currentTimeSec.value);
    const targetController = type === 'h' ? this.hour : type === 'm' ? this.minute : this.second;
    const previousTime = type === 'h' ? h : type === 'm' ? m : s;

    if (isEmpty(inputElement.value)) {
      targetController.set(this.formatTimeToStr(previousTime));

      return;
    }

    targetController.set(this.formatTimeToStr(toNumber(inputElement.value)));
  }

  protected onInput(event: Event, controller: WritableSignal<string>): void {
    const inputElement = event.target as HTMLInputElement;

    if (isNil(inputElement) || isEmpty(inputElement.value)) {
      return;
    }

    controller.set(inputElement.value);
  }

  protected onClickTimeDisplay(): void {
    this.clickTimeDisplay.emit();
  }

  protected onFocusOut(): void {
    const inputWrapper = untracked(() => this.inputWrapper()?.nativeElement);
    const playableSections = untracked(() => this.playableSections());

    if (isNil(inputWrapper)) {
      return;
    }

    const inputs = inputWrapper.querySelectorAll('input');

    setTimeout(() => {
      const hasFoucsedInput = some(inputs, inputElement => inputElement === document.activeElement);

      if (!hasFoucsedInput) {
        const currentTimeSec = Duration.fromObject({
          hour: toNumber(this.hour()),
          minute: toNumber(this.minute()),
          second: toNumber(this.second()),
        }).shiftTo('seconds').seconds;

        const result = this.playableTimeService.calcProximityTimeSec(currentTimeSec, playableSections, 'close');

        this.currentTimeSec.setValue(result);
        this.focusoutTimeDisplay.emit();
      }
    });
  }

  private formatTimeToStr(unitDuration: number): string {
    return unitDuration < 10 ? `0${unitDuration}` : toString(unitDuration);
  }

  private normalizeTime(durationSec: number): {h: number; m: number; s: number} {
    return {
      h: Math.floor(durationSec / 3600),
      m: Math.floor((durationSec % 3600) / 60),
      s: durationSec % 60,
    };
  }

  private setCurrentTimeDisplay(timeSec: number): void {
    const {h, m, s} = this.normalizeTime(timeSec);

    this.hour.set(this.formatTimeToStr(h));
    this.minute.set(this.formatTimeToStr(m));
    this.second.set(this.formatTimeToStr(s));
  }

  private calculateMaxValue(durationSec: number): void {
    this.maxHour = Math.floor(durationSec / 3600);
    this.maxMinute = 59;
    this.maxSecond = 59;
  }

  private subsDurationSec(): void {
    effect(
      () => {
        this.calculateMaxValue(this.durationSec());
      },
      {allowSignalWrites: true}
    );
  }

  private subsCurrentTimeSecChange(): void {
    this.currentTimeSec.valueChanges.pipe(untilDestroyed(this)).subscribe(currentTimeSec => {
      this.propagateChange(currentTimeSec);
      this.setCurrentTimeDisplay(currentTimeSec);
    });
  }
}
