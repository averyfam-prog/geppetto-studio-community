# Capture notes

Use the source checkout and WebGPU with seed 42. Save JPEG copies at quality 88 with no overlays or cropping.

- Run the voyage instructions in [BUILD.md](../portable/BUILD.md#test-editable-descriptions) using the default Salt Passage description. Use port.png for dock.jpg, sea.png for sailing.jpg and touch-sea.png for touch.jpg. The camera follows the ship after 250 forward ticks. The desktop viewport is 1200 by 675 and touch is emulated at 800 by 440.
- Run `node portable/verify_short.mjs --description` for race.png. Use the starting chase camera on the two-lap mesa course.
- Run `node portable/verify_weather.mjs evidence/weather` for storybook-interior.png. The clear, high-quality village fixture looks into the last house at tick 95 and checks animation 22 ticks later.
- Run `node portable/verify_editor.mjs` and use compare.png for editor.png. The two frames have identical sailing inputs and camera settings.
