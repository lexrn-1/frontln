import { test, expect, Page } from '@playwright/test';
const api = 'http://localhost:20880/api/v1';
const auth = 'http://127.0.0.1:9099';
const password = 'ProfileTests123!';
async function account() {
  const id = crypto.randomUUID().replaceAll('-', '').slice(0,12);
  const email = `profile-${id}@example.test`, username = `p_${id}`;
  const response = await fetch(`${auth}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),
  });
  expect(response.status).toBe(200);
  const user = await response.json();
  expect((await fetch(`${api}/me/complete`,{method:'POST',headers:{Authorization:`Bearer ${user.idToken}`,'Content-Type':'application/json'},
    body:JSON.stringify({firstName:'Ana',lastName:'Perfil',username,avatar:'avatar-1'})})).status).toBe(200);
  return {...user,email,username};
}
async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Correo',{exact:true}).fill(email);
  await page.getByLabel('Contraseña',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Iniciar sesión',exact:true}).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/perfil');
  await expect(page.getByRole('button',{name:'Editar perfil',exact:true})).toBeVisible();
}
test('US-04: edición persistente, cancelar, colisiones de username/correo y verificación real con emulador', async ({page,browser}) => {
  const [user,other] = await Promise.all([account(),account()]);
  await login(page,user.email);
  await page.getByRole('button',{name:'Editar perfil',exact:true}).click();
  const form = page.getByRole('form',{name:'Editar perfil'});
  await form.getByLabel('Nombres',{exact:true}).fill('Descartar');
  await form.getByRole('button',{name:'Cancelar',exact:true}).click();
  await page.getByRole('button',{name:'Editar perfil',exact:true}).click();
  await expect(form.getByLabel('Nombres',{exact:true})).toHaveValue('Ana');
  await form.getByLabel('Nombre de usuario',{exact:true}).fill(other.username);
  await form.getByRole('button',{name:'Guardar cambios'}).click();
  await expect(form.getByText('Este nombre de usuario ya está en uso.')).toBeVisible();
  const changed = `new_${user.username.slice(2)}`;
  await form.getByLabel('Nombre de usuario',{exact:true}).fill(changed);
  await form.getByLabel('Nombres',{exact:true}).fill('Actualizada');
  await form.getByRole('radio',{name:'Avatar Menta',exact:true}).check({force:true});
  await form.getByRole('button',{name:'Guardar cambios'}).click();
  await expect(page.getByText('Perfil actualizado correctamente',{exact:true})).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:'Editar perfil',exact:true}).click();
  await expect(form.getByLabel('Nombres',{exact:true})).toHaveValue('Actualizada');
  await expect(form.getByLabel('Nombre de usuario',{exact:true})).toHaveValue(changed);
  await expect(form.getByRole('radio',{name:'Avatar Menta',exact:true})).toBeChecked();
  await form.getByRole('button',{name:'Cancelar',exact:true}).click();
  const emailForm = page.getByRole('form',{name:'Cambiar correo',exact:true});
  await emailForm.getByLabel('Nuevo correo',{exact:true}).fill(other.email);
  await emailForm.getByLabel('Contraseña actual',{exact:true}).fill(password);
  await emailForm.getByRole('button',{name:'Verificar nuevo correo'}).click();
  await expect(emailForm.getByRole('alert')).toContainText('Ese correo ya está en uso');
  const newEmail = `verified-${user.email}`;
  await emailForm.getByLabel('Nuevo correo',{exact:true}).fill(newEmail);
  await emailForm.getByLabel('Contraseña actual',{exact:true}).fill('wrong-password');
  await emailForm.getByRole('button',{name:'Verificar nuevo correo'}).click();
  await expect(emailForm.getByRole('alert')).toContainText('contraseña actual no es correcta');
  await emailForm.getByLabel('Contraseña actual',{exact:true}).fill(password);
  await emailForm.getByRole('button',{name:'Verificar nuevo correo'}).click();
  await expect(emailForm.getByRole('status')).toContainText('Revisa');
  // Only the emulator exposes OOB codes; real email delivery remains an external check.
  const codes = await (await fetch(`${auth}/emulator/v1/projects/demo-app-meet/oobCodes`)).json();
  const code = codes.oobCodes.find((c:any)=>c.requestType==='VERIFY_AND_CHANGE_EMAIL' && (c.email===user.email || c.newEmail===newEmail));
  expect(code).toBeTruthy();
  const applied = await fetch(`${auth}/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-key`,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({oobCode:code.oobCode}),
  });
  expect(applied.status).toBe(200);
  const context = await browser.newContext();
  try {
    const fresh = await context.newPage();
    await login(fresh,newEmail);
    await expect(fresh.getByText(newEmail,{exact:true})).toBeVisible();
    const persisted = await (await fetch(`http://localhost:8085/v1/projects/demo-app-meet/databases/(default)/documents/users/${user.localId}`,{
      headers:{Authorization:'Bearer owner'},
    })).json();
    expect(persisted.fields.email.stringValue).toBe(newEmail);
  } finally { await context.close(); }
});

test('US-05: Cancelar y Esc restauran foco sin borrar; confirmar elimina y redirige al login', async ({page}) => {
  const user = await account();
  await login(page,user.email);
  const trigger = page.getByRole('button',{name:'Eliminar cuenta',exact:true});
  await trigger.click();
  const dialog = page.getByRole('dialog',{name:'¿Eliminar tu cuenta?'});
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  expect((await fetch(`${api}/me`,{headers:{Authorization:`Bearer ${user.idToken}`}})).status).toBe(200);
  await trigger.click();
  await dialog.getByRole('button',{name:'Sí, eliminar mi cuenta',exact:true}).click();
  await expect(page).toHaveURL(/login/);
  await expect.poll(async () => (await fetch(`http://localhost:8085/v1/projects/demo-app-meet/databases/(default)/documents/users/${user.localId}`,{
    headers:{Authorization:'Bearer owner'},
  })).status, {timeout:120000}).toBe(404);
});
