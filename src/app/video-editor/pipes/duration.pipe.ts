import {Pipe, PipeTransform} from '@angular/core';
import {Duration} from 'luxon';

@Pipe({name: 'duration', standalone: true})
export class DurationPipe implements PipeTransform {
  transform(duration: number, format: string): string {
    return Duration.fromObject({seconds: duration}).toFormat(format);
  }
}
