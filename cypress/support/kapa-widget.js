import { installKapaWidget } from '../../playwright/support/kapa-widget.js';

export function mockKapaWidget(settings) {
  const options = JSON.stringify(settings || {});
  cy.intercept('https://widget.kapa.ai/kapa-widget.bundle.js', {
    headers: { 'content-type': 'application/javascript' },
    body: `(${installKapaWidget.toString()})(${options});`,
  });
}
