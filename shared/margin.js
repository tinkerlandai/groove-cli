export const ESTIMATE_MARGIN = 1.5;

export const withMargin = (credits        ) => Math.ceil(credits * ESTIMATE_MARGIN);
