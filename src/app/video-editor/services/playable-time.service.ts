import {Injectable} from '@angular/core';
import {isEqual, uniqWith} from 'lodash-es';

@Injectable({providedIn: 'root'})
export class PlayableTimeService {
  calcProximityTimeSec(
    targetTimeSec: number,
    _playableSections: VideoEditor.PlayableSection[],
    mode: 'max' | 'close' = 'close'
  ): number {
    if (_playableSections.length === 0) {
      return targetTimeSec;
    }

    const playableSections = this.truncateSection(_playableSections);

    for (let idx = 0; idx < playableSections.length; idx++) {
      const {startTimeSec, endTimeSec} = playableSections[idx];

      if (targetTimeSec < startTimeSec && idx > 0) {
        if (mode === 'close') {
          const previousEndTimeSec = playableSections[idx - 1].endTimeSec;

          return targetTimeSec - previousEndTimeSec < startTimeSec - targetTimeSec ? previousEndTimeSec : startTimeSec;
        } else {
          return startTimeSec;
        }
      } else if (targetTimeSec < startTimeSec && idx === 0) {
        return startTimeSec;
      } else if (startTimeSec <= targetTimeSec && targetTimeSec <= endTimeSec) {
        return targetTimeSec;
      } else if (targetTimeSec > endTimeSec && idx === playableSections.length - 1) {
        return endTimeSec;
      }
    }

    return targetTimeSec;
  }

  calcTotalActiveTime(fromTimeSec: number, playableSections: VideoEditor.PlayableSection[]): number {
    if (playableSections.length <= 0) {
      return 0;
    }

    let result = 0;

    for (let i = 0; i < playableSections.length; i++) {
      const {startTimeSec, endTimeSec} = playableSections[i];

      if (fromTimeSec <= startTimeSec) {
        break;
      } else if (endTimeSec < fromTimeSec) {
        result += endTimeSec - startTimeSec;

        continue;
      }

      result += fromTimeSec - startTimeSec;
    }

    return result;
  }

  convertActiveSectionTime(totalSec: number, playableSections: VideoEditor.PlayableSection[]): number {
    if (playableSections.length <= 0 || totalSec <= 0) {
      return 0;
    }

    let resultTimeSec = playableSections[0].startTimeSec;
    let remain = totalSec;

    for (let i = 0; i < playableSections.length && remain !== 0; i++) {
      const {startTimeSec, endTimeSec} = playableSections[i];
      const curSectionTime = endTimeSec - startTimeSec;

      if (curSectionTime < remain) {
        remain -= curSectionTime;
        resultTimeSec = endTimeSec;
      } else {
        resultTimeSec = startTimeSec + remain;
        remain = 0;
      }
    }

    return resultTimeSec;
  }

  percentageToSec(percentage: number, playableSections: VideoEditor.PlayableSection[]): number {
    const sum = playableSections.reduce((acc, cur) => {
      const {startTimeSec, endTimeSec} = cur;

      return acc + endTimeSec - startTimeSec;
    }, 0);

    return (percentage / 100) * sum;
  }

  sumPlayableTime(currentTimeSec: number, operand: number, playableSections: VideoEditor.PlayableSection[]): number {
    const totalActiveTime = this.calcTotalActiveTime(currentTimeSec, playableSections);

    return this.convertActiveSectionTime(totalActiveTime + operand, playableSections);
  }

  isInPlayableSection(timeSec: number, playableSections: VideoEditor.PlayableSection[]): boolean {
    return playableSections.some(({startTimeSec, endTimeSec}) => startTimeSec <= timeSec && timeSec <= endTimeSec);
  }

  sumPlayableSections(playableSections: VideoEditor.PlayableSection[]): number {
    const sections = this.mergePlayableSections(playableSections);

    return sections.reduce((acc, cur) => {
      return acc + cur.endTimeSec - cur.startTimeSec;
    }, 0);
  }

  mergePlayableSections(playableSections: VideoEditor.PlayableSection[]): VideoEditor.PlayableSection[] {
    if (playableSections.length <= 1) {
      return playableSections;
    }

    const sortedSections = playableSections.sort((a, b) => a.startTimeSec - b.startTimeSec);
    const mergedSections = [sortedSections[0]];

    for (let i = 1; i < sortedSections.length; i++) {
      const {startTimeSec: prevStartTimeSec, endTimeSec: prevEndTimeSec} = mergedSections[mergedSections.length - 1];
      const {startTimeSec, endTimeSec} = sortedSections[i];

      // cattus.nets(2025.03.13): [0, 100] [101, 200] 이렇게 있을 때, 100초에서 101초 사이에 1초의 간격이 있지만 [0, 200) 이렇게 합칩니다.
      //  왜냐하면 현재 UI로는 100~101 을 선택할 수 없기 때문입니다.
      if (prevEndTimeSec + 1 >= startTimeSec) {
        mergedSections[mergedSections.length - 1] = {
          id: mergedSections[mergedSections.length - 1].id, // cattus.nets(2024.11.08): id 는 의미가 없습니다.
          startTimeSec: prevStartTimeSec,
          endTimeSec: Math.max(prevEndTimeSec, endTimeSec),
        };
      } else {
        mergedSections.push(sortedSections[i]);
      }
    }

    return mergedSections;
  }

  findIntersection(
    playableSections: VideoEditor.PlayableSection[],
    targetSection: VideoEditor.Section
  ): VideoEditor.Section[] {
    const result = [];

    for (const playableSection of playableSections) {
      const {startTimeSec, endTimeSec} = playableSection;
      const {startTimeSec: targetStartTimeSec, endTimeSec: targetEndTimeSec} = targetSection;

      const intersectionStartTimeSec = Math.max(startTimeSec, targetStartTimeSec);
      const intersectionEndTimeSec = Math.min(endTimeSec, targetEndTimeSec);

      if (intersectionStartTimeSec < intersectionEndTimeSec) {
        result.push({
          startTimeSec: intersectionStartTimeSec,
          endTimeSec: intersectionEndTimeSec,
        });
      }
    }

    return result;
  }

  subtractSection(minuend: VideoEditor.Section, subtrahends: VideoEditor.Section[]): VideoEditor.Section[] {
    if (subtrahends.length === 0) {
      return [minuend];
    }

    const result: VideoEditor.Section[] = [];

    for (let i = 0; i < subtrahends.length; i++) {
      const subtrahend = subtrahends[i];
      const hasNextSubtrahend = i + 1 < subtrahends.length;
      const hasPrevSubtrahend = i - 1 >= 0;

      if (subtrahend.startTimeSec <= minuend.startTimeSec && subtrahend.endTimeSec >= minuend.endTimeSec) {
        return [];
      } else if (subtrahend.startTimeSec <= minuend.startTimeSec && subtrahend.endTimeSec < minuend.endTimeSec) {
        result.push({
          startTimeSec: subtrahend.endTimeSec,
          endTimeSec: hasNextSubtrahend
            ? Math.min(subtrahends[i + 1].startTimeSec, minuend.endTimeSec)
            : minuend.endTimeSec,
        });
      } else if (minuend.startTimeSec < subtrahend.startTimeSec && subtrahend.endTimeSec < minuend.endTimeSec) {
        result.push({startTimeSec: minuend.startTimeSec, endTimeSec: subtrahend.startTimeSec});
        result.push({startTimeSec: subtrahend.endTimeSec, endTimeSec: minuend.endTimeSec});
      } else if (minuend.startTimeSec < subtrahend.startTimeSec && minuend.endTimeSec <= subtrahend.endTimeSec) {
        result.push({
          startTimeSec: hasPrevSubtrahend
            ? Math.max(minuend.startTimeSec, subtrahends[i - 1].endTimeSec)
            : minuend.startTimeSec,
          endTimeSec: subtrahend.startTimeSec,
        });
      }
    }

    if (result.length === 0) {
      return [minuend];
    }

    return uniqWith(result, isEqual);
  }

  needToCorrectPlayableSections(duration: number, playableSections: VideoEditor.PlayableSection[]): boolean {
    return (
      duration > 0 && playableSections.length > 0 && duration < playableSections[playableSections.length - 1].endTimeSec
    );
  }

  correctSections(duration: number, _playableSections: VideoEditor.PlayableSection[]): VideoEditor.PlayableSection[] {
    const playableSections = _playableSections.slice();

    playableSections[playableSections.length - 1].endTimeSec = duration;

    return playableSections;
  }

  getContainingSectionIdx(playableSections: VideoEditor.PlayableSection[], timeSec: number): number {
    return playableSections.findIndex(({startTimeSec, endTimeSec}) => startTimeSec <= timeSec && timeSec <= endTimeSec);
  }

  splitPlayableSection(
    playableSections: VideoEditor.PlayableSection[],
    targetTimeSec: number,
    minPlayableSectionDuration: number
  ): VideoEditor.PlayableSection[] {
    const currentSectionIdx = this.getContainingSectionIdx(playableSections, targetTimeSec);

    if (currentSectionIdx === -1) {
      return [];
    }

    const currentSection = playableSections[currentSectionIdx];

    if (
      targetTimeSec - currentSection.startTimeSec < minPlayableSectionDuration ||
      currentSection.endTimeSec - targetTimeSec < minPlayableSectionDuration
    ) {
      return [];
    }

    // cattus.nets(2025.03.13): [0, 100] [101, 200] 이렇게 있을 때, 100초에서 101초 사이에 1초의 간격이 있지만 [0, 200) 이렇게 합칩니다.
    //  왜냐하면 현재 UI로는 100~101 을 선택할 수 없기 때문입니다.
    const newSection = {startTimeSec: targetTimeSec + 1, endTimeSec: currentSection.endTimeSec};

    currentSection.endTimeSec = targetTimeSec;

    const newPlayableSections = this.setIdToPlayableSections([
      ...playableSections.slice(0, currentSectionIdx + 1),
      newSection,
      ...playableSections.slice(currentSectionIdx + 1),
    ]);

    return newPlayableSections;
  }

  setIdToPlayableSections(playableSections: Omit<VideoEditor.PlayableSection, 'id'>[]): VideoEditor.PlayableSection[] {
    return playableSections.map((section, index) => ({...section, id: index}));
  }

  isFullTime(playableSection: VideoEditor.PlayableSection, durationSec: number): boolean {
    return Math.floor(playableSection.endTimeSec - playableSection.startTimeSec) >= durationSec;
  }

  private truncateSection(sections: VideoEditor.Section[]): VideoEditor.Section[] {
    return sections.map(({startTimeSec, endTimeSec}) => ({
      startTimeSec: Math.floor(startTimeSec),
      endTimeSec: Math.floor(endTimeSec),
    }));
  }
}
