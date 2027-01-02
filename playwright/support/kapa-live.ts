import { expect, type Page } from '@playwright/test';
import { expectChatState, KAPA_SCRIPT } from './kapa.ts';
import { dismissNotifications } from './notifications.ts';

interface LiveAnswer {
  acknowledged: boolean;
  completed: boolean;
}
interface LiveWindow extends Window {
  Kapa(event: string, listener: (data?: { question?: string }) => void): void;
  liveAnswer: LiveAnswer;
}

export const themes = ['dark', 'light'] as const;

export async function openLiveChat(
  page: Page,
  viewport: { width: number; height: number }
): Promise<void> {
  await page.setViewportSize(viewport);
  await page.goto('/influxdb3/core/get-started/write/');
  await dismissNotifications(page);
  await page.locator('.ask-ai-button').click();
  await expect(page.locator('body'), 'the Kapa widget opens').toHaveAttribute(
    'data-ask-ai-state',
    'open',
    { timeout: 60_000 }
  );
}

export async function reopenChat(page: Page): Promise<void> {
  await expect(page.locator('.ask-ai-button')).toBeFocused();
  await page.locator('.ask-ai-button').click();
  await expectChatState(page, 'open');
}

/** Submits a question and waits until the widget acknowledges it. */
export async function askQuestion(page: Page, question: string): Promise<void> {
  await page.evaluate((expected) => {
    const live = window as unknown as LiveWindow;
    live.liveAnswer = { acknowledged: false, completed: false };
    live.Kapa('onAskAIQuerySubmit', (data) => {
      if (data?.question === expected) live.liveAnswer.acknowledged = true;
    });
    live.Kapa('onAskAIAnswerCompleted', () => {
      live.liveAnswer.completed = true;
    });
  }, question);
  const composer = page.locator('#kapa-modal-content textarea');
  await composer.fill(question);
  await composer.press('Enter');
  await expectAnswerProgress(page, 'acknowledged', 30_000);
}

export async function expectAnswerProgress(
  page: Page,
  step: keyof LiveAnswer,
  timeout: number
): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(
          (key) => (window as unknown as LiveWindow).liveAnswer[key],
          step
        ),
      { message: `the answer is ${step}`, timeout }
    )
    .toBe(true);
}

export async function switchTheme(
  page: Page,
  theme: (typeof themes)[number]
): Promise<void> {
  await page.locator(`.theme-switch-${theme}`).click();
  await expect(page.locator('body')).toHaveAttribute('data-theme', theme);
}

export async function expectOneKapaScript(page: Page): Promise<void> {
  await expect(page.locator(`script[src="${KAPA_SCRIPT}"]`)).toHaveCount(1);
}
