export interface HueSaturationBrightness {
    hue: number;
    saturation: number;
    brightness: number;
}

export function clampUnit(value: number): number {
    return Math.min(1, Math.max(0, value));
}

export function isValidHexColor(text: string): boolean {
    return /^#[0-9a-fA-F]{6}$/.test(text.trim());
}

export function hexToHueSaturationBrightness(hexColor: string): HueSaturationBrightness {
    const cleaned = hexColor.replace("#", "");
    const red = parseInt(cleaned.slice(0, 2), 16) / 255;
    const green = parseInt(cleaned.slice(2, 4), 16) / 255;
    const blue = parseInt(cleaned.slice(4, 6), 16) / 255;

    const maximumChannel = Math.max(red, green, blue);
    const minimumChannel = Math.min(red, green, blue);
    const channelRange = maximumChannel - minimumChannel;

    let hue = 0;
    if (channelRange > 0) {
        if (maximumChannel === red) {
            hue = 60 * (((green - blue) / channelRange) % 6);
        } else if (maximumChannel === green) {
            hue = 60 * ((blue - red) / channelRange + 2);
        } else {
            hue = 60 * ((red - green) / channelRange + 4);
        }
    }
    if (hue < 0) hue += 360;

    const saturation = maximumChannel === 0 ? 0 : channelRange / maximumChannel;
    return { hue, saturation, brightness: maximumChannel };
}

export function hueSaturationBrightnessToHex({
                                                 hue,
                                                 saturation,
                                                 brightness,
                                             }: HueSaturationBrightness): string {
    const chroma = brightness * saturation;
    const hueSector = (hue % 360) / 60;
    const secondary = chroma * (1 - Math.abs((hueSector % 2) - 1));
    const matchOffset = brightness - chroma;

    let redPrime = 0;
    let greenPrime = 0;
    let bluePrime = 0;

    if (hueSector < 1) {
        redPrime = chroma;
        greenPrime = secondary;
    } else if (hueSector < 2) {
        redPrime = secondary;
        greenPrime = chroma;
    } else if (hueSector < 3) {
        greenPrime = chroma;
        bluePrime = secondary;
    } else if (hueSector < 4) {
        greenPrime = secondary;
        bluePrime = chroma;
    } else if (hueSector < 5) {
        redPrime = secondary;
        bluePrime = chroma;
    } else {
        redPrime = chroma;
        bluePrime = secondary;
    }

    const formatByte = (channelValue: number) =>
        Math.round((channelValue + matchOffset) * 255)
            .toString(16)
            .padStart(2, "0")
            .toUpperCase();

    return `#${formatByte(redPrime)}${formatByte(greenPrime)}${formatByte(bluePrime)}`;
}