import React from 'react';
import { Composition } from 'remotion';
import { ShortsVideo } from './ShortsVideo';

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="ShortsVideo"
        component={ShortsVideo}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          title: 'Lumio 2D Studio',
          theme: 'papercut',
          scenes: [
            {
              heading: 'Prompt-Driven 2D',
              caption: 'Every scene adapts automatically to your story prompt.',
              setting: 'temple',
              character: 'devotee',
              expression: 'praying',
              prop: 'diya',
              camera: 'zoom_in',
              mood: 'energetic',
              durationInFrames: 150,
            },
          ],
          musicUrl: null,
        }}
        calculateMetadata={({ props }) => {
          const totalFrames = (props.scenes || []).reduce(
            (sum, s) => sum + Math.max(60, Number(s.durationInFrames) || 120),
            0
          );
          return {
            durationInFrames: Math.max(90, totalFrames),
            fps: 30,
            width: 1080,
            height: 1920,
          };
        }}
      />
    </>
  );
};
