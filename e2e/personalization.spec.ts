import { test, expect } from "@playwright/test";
const user = "00000000-0000-4000-8000-000000000001";
for (const cloud of [true, false])
  test(`personalização com ${cloud ? "sincronização na conta" : "migração pendente e cache local"}`, async ({
    page,
  }) => {
    let preferences: any = null,
      saves = 0;
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(
      ({ user }) => {
        localStorage.setItem(
          "sb-domino-test-auth-token",
          JSON.stringify({
            access_token: "test-token",
            refresh_token: "test-refresh",
            token_type: "bearer",
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            expires_in: 3600,
            user: {
              id: user,
              email: "teste@example.com",
              aud: "authenticated",
              role: "authenticated",
              app_metadata: {},
              user_metadata: {},
            },
          }),
        );
      },
      { user },
    );
    await page.route("https://domino-test.supabase.co/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/rpc/save_dashboard_preferences")) {
        saves++;
        if (!cloud) {
          await route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({
              code: "PGRST202",
              message: "Function missing",
            }),
          });
          return;
        }
        const p = route.request().postDataJSON();
        preferences = {
          brand_name: p.p_brand_name,
          logo_data_url: p.p_logo_data_url,
          colors: p.p_colors,
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: "null",
        });
        return;
      }
      if (path.endsWith("/user_preferences") && !cloud) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ code: "PGRST205", message: "Table missing" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          path.endsWith("/user_preferences") && preferences
            ? [preferences]
            : [],
        ),
      });
    });
    await page.goto("/");
    await page
      .getByRole("button", { name: "Personalizar", exact: true })
      .click();
    await page.getByRole("button", { name: "Claro", exact: true }).click();
    await page
      .getByLabel("Nome da aplicação", { exact: true })
      .fill("Alteração descartada");
    await expect(
      page.getByRole("link", { name: "Alteração descartada", exact: true }),
    ).toHaveCount(1);
    await page
      .getByRole("button", { name: "Fechar personalização", exact: true })
      .click();
    await expect(
      page.getByRole("link", { name: "Minha Lista", exact: true }),
    ).toBeVisible();
    expect(saves).toBe(0);
    await page
      .getByRole("button", { name: "Personalizar", exact: true })
      .click();
    await page.getByRole("button", { name: "Claro", exact: true }).click();
    await page
      .getByLabel("Nome da aplicação", { exact: true })
      .fill("Equipe Aurora");
    await page.getByLabel("Cor de destaque", { exact: true }).fill("#e55a21");
    await expect(page.locator(".theme-preview")).toHaveCSS("--blue", "#e55a21");
    await page.getByLabel("Logo da aplicação", { exact: true }).setInputFiles({
      name: "logo.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGfoAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await expect(
      page.getByRole("button", { name: "Remover logo", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Salvar personalização", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText(
      cloud ? "salva na sua conta" : "Salvo neste navegador",
    );
    if (cloud) {
      await page.screenshot({
        path: "test-results/personalization-panel.png",
        fullPage: true,
      });
      await page.setViewportSize({ width: 390, height: 844 });
      const box = await page
        .getByRole("dialog", { name: "Personalizar dashboard", exact: true })
        .boundingBox();
      expect(box?.width).toBeLessThanOrEqual(390);
      await page.screenshot({
        path: "test-results/personalization-mobile.png",
        fullPage: true,
      });
      await page.setViewportSize({ width: 1280, height: 720 });
    }
    await page
      .getByRole("button", { name: "Fechar personalização", exact: true })
      .click();
    await expect(page).toHaveTitle("Equipe Aurora");
    expect(saves).toBe(1);
    if (cloud)
      await page.evaluate(
        ({ user }) => localStorage.removeItem("minha-lista:theme:v1:" + user),
        { user },
      );
    await page.reload();
    await expect(
      page.getByRole("link", { name: "Equipe Aurora", exact: true }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveCSS(
      "background-color",
      "rgb(243, 245, 249)",
    );
    await expect(page.locator(".brand-logo")).toHaveAttribute(
      "src",
      /^data:image\/png;base64,/,
    );
    await page
      .getByRole("button", { name: "Personalizar", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Restaurar padrão", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Salvar personalização", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText(
      cloud ? "salva na sua conta" : "Salvo neste navegador",
    );
    await page
      .getByRole("button", { name: "Fechar personalização", exact: true })
      .click();
    await expect(page).toHaveTitle("Minha Lista");
    await expect(page.locator(".brand-logo")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
