"""End-to-end VEX security checks against a connected test environment.
Creates random temporary accounts, exercises real RLS and UI, then removes all fixtures.
Run: python3 tests/vex_security.py (requires server-only backend credentials).
"""
import asyncio
import os
import secrets
import uuid
from pathlib import Path
import requests
from playwright.async_api import async_playwright

URL = os.environ['SUPABASE_URL']
KEY = os.environ['SUPABASE_SERVICE_ROLE_KEY']
PUBLIC = os.environ['SUPABASE_PUBLISHABLE_KEY']
ORIGIN = os.environ.get('VEX_TEST_ORIGIN', 'http://localhost:8080')
ADMIN = {'apikey': KEY, 'Authorization': f'Bearer {KEY}'}
ARTIFACTS = Path('/tmp/browser/vex')
ARTIFACTS.mkdir(parents=True, exist_ok=True)
users = []
workspaces = []

def admin(method, path, body=None):
    response = requests.request(method, URL + path, headers=ADMIN, json=body, timeout=30)
    response.raise_for_status()
    return response.json() if response.content else None

def user_request(user, method, table, body=None, query=''):
    return requests.request(method, URL + '/rest/v1/' + table + query,
        headers={'apikey': PUBLIC, 'Authorization': 'Bearer ' + user['token'], 'Prefer': 'return=representation'}, json=body, timeout=30)

def check(condition, label):
    if not condition:
        raise AssertionError(label)
    print('PASS:', label)

def account(name):
    email = f'vex-test-{uuid.uuid4().hex}@example.com'
    password = secrets.token_urlsafe(32) + 'aA1!'
    created = admin('POST', '/auth/v1/admin/users', {'email': email, 'password': password, 'email_confirm': True, 'user_metadata': {'name': name}})
    user = {'id': created['id'], 'email': email, 'password': password, 'name': name}
    users.append(user)
    auth = requests.post(URL + '/auth/v1/token?grant_type=password', headers={'apikey': PUBLIC}, json={'email': email, 'password': password}, timeout=30)
    auth.raise_for_status()
    user['token'] = auth.json()['access_token']
    return user

async def login(page, user, destination):
    await page.goto(ORIGIN, wait_until='domcontentloaded')
    await page.get_by_label('E-mail', exact=True).fill(user['email'])
    await page.get_by_label('Senha', exact=True).fill(user['password'])
    await page.get_by_role('button', name='Entrar na plataforma').click()
    await page.wait_for_url('**/' + destination, timeout=30000)
    await page.wait_for_load_state('domcontentloaded')

async def main():
    master = account('Administrador de teste')
    member_a = account('Colaborador de teste A')
    member_b = account('Colaborador de teste B')
    admin('POST', '/rest/v1/user_roles', {'user_id': master['id'], 'role': 'master'})
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        master_context = await browser.new_context(viewport={'width':1440,'height':1000})
        page = await master_context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        await login(page, master, 'master')
        await page.get_by_role('heading', name='Workspaces', exact=True).wait_for()
        check(True, 'Master signs in and reaches the real Master environment')
        names = ['VEX Teste A ' + uuid.uuid4().hex[:6], 'VEX Teste B ' + uuid.uuid4().hex[:6]]
        for name in names:
            await page.get_by_role('button', name='Novo Workspace').click()
            await page.get_by_label('Nome do Workspace', exact=True).fill(name)
            await page.get_by_role('button', name='Criar Workspace', exact=True).click()
            await page.get_by_role('dialog').wait_for(state='hidden')
            await page.get_by_text(name, exact=True).wait_for()
            response = user_request(master, 'GET', 'workspaces', query='?name=eq.' + requests.utils.quote(name))
            response.raise_for_status()
            workspaces.append(response.json()[0]['id'])
        check(len(workspaces) == 2, 'Master creates two Workspaces through the UI and reads them back')
        for wid in workspaces:
            settings = user_request(master, 'GET', 'workspace_settings', query='?workspace_id=eq.' + wid)
            settings.raise_for_status()
            check(len(settings.json()) == 1, 'The new Workspace has its settings row')
        first = user_request(master, 'GET', 'workspaces', query='?id=eq.' + workspaces[0]).json()[0]
        duplicate = user_request(master, 'POST', 'workspaces', {'name': 'Duplicado', 'slug': first['slug']})
        check(duplicate.status_code == 409, 'A duplicate slug is rejected by the database')
        for name, member in zip(names, [member_a, member_b]):
            await page.get_by_role('link', name='Ver detalhes de ' + name, exact=True).click()
            await page.get_by_role('heading', name=name, exact=True).wait_for()
            await page.get_by_role('button', name='Adicionar responsável', exact=True).click()
            dialog = page.get_by_role('dialog')
            await dialog.get_by_label('Nome', exact=True).fill(member['name'])
            await dialog.get_by_label('E-mail', exact=True).fill(member['email'])
            await dialog.get_by_role('button', name='Adicionar responsável', exact=True).click()
            await dialog.wait_for(state='hidden')
            owners = user_request(master, 'GET', 'workspace_members', query='?role=eq.owner&select=user_id,role,workspace_id')
            owners.raise_for_status()
            check(any(o['user_id'] == member['id'] and o['role'] == 'owner' for o in owners.json()),
                  'Owner is linked with the owner role: ' + member['email'])
            await page.get_by_role('link', name='Voltar para Workspaces', exact=True).click()
            await page.get_by_role('heading', name='Workspaces', exact=True).wait_for()
        check(len(user_request(master, 'GET', 'workspace_members').json()) == 2, 'Users linked through the UI; Master is not automatically a member')
        await page.screenshot(path=str(ARTIFACTS / 'master-desktop.png'))
        await page.set_viewport_size({'width':390,'height':844})
        await page.wait_for_function("new DOMMatrix(getComputedStyle(document.querySelector('.app-sidebar')).transform).m41 <= -249")
        await page.screenshot(path=str(ARTIFACTS / 'master-mobile.png'))
        check(not await page.evaluate('document.documentElement.scrollWidth>window.innerWidth'), 'Master mobile layout has no page overflow')
        await page.get_by_role('button', name='Abrir menu', exact=True).click()
        await page.wait_for_function("new DOMMatrix(getComputedStyle(document.querySelector('.app-sidebar')).transform).m41 >= -1")
        check(await page.get_by_role('button', name='Fechar menu', exact=True).is_visible(), 'Mobile navigation opens')
        await page.get_by_role('button', name='Fechar menu', exact=True).click()
        await page.wait_for_function("new DOMMatrix(getComputedStyle(document.querySelector('.app-sidebar')).transform).m41 <= -249")
        await page.set_viewport_size({'width':1440,'height':1000})
        for member, own, other in [(member_a,workspaces[0],workspaces[1]),(member_b,workspaces[1],workspaces[0])]:
            rows = user_request(member,'GET','workspaces').json()
            check(len(rows)==1 and rows[0]['id']==own, 'RLS isolates Workspace reads for each member')
            check(user_request(member,'GET','workspaces',query='?id=eq.'+other).json()==[], 'Changing an ID cannot read another Workspace')
            profiles = user_request(member,'GET','profiles').json()
            check(len(profiles)==1 and profiles[0]['id']==member['id'], 'Profile RLS returns only the authenticated profile')
            settings = user_request(member,'GET','workspace_settings').json()
            check(len(settings)==1 and settings[0]['workspace_id']==own, 'Workspace settings are isolated by membership')
        check(user_request(member_a,'POST','user_roles',{'user_id':member_a['id'],'role':'master'}).status_code in (401,403), 'Regular user cannot self-assign Master through the Data API')
        check(user_request(member_a,'POST','workspaces',{'name':'Forbidden workspace','slug':'forbidden-'+uuid.uuid4().hex}).status_code in (401,403), 'Regular user cannot create Workspaces')
        check(user_request(member_a,'POST','workspace_members',{'workspace_id':workspaces[1],'user_id':member_a['id'],'role':'owner'}).status_code in (401,403), 'Regular user cannot self-assign another Workspace or owner role')
        check(user_request(member_a,'PATCH','workspaces',{'status':'suspended'},'?id=eq.'+workspaces[0]).json()==[], 'Regular user cannot administer their Workspace')
        check(user_request(member_a,'POST','rpc/link_workspace_member',{'p_workspace_id':workspaces[1],'p_email':member_a['email'],'p_role':'owner'}).status_code in (401,403), 'Administrative RPC rejects non-Master caller')
        duplicate = user_request(master,'POST','workspace_members',{'workspace_id':workspaces[0],'user_id':member_a['id'],'role':'employee'})
        check(duplicate.status_code==409, 'Duplicate Workspace membership is rejected by the database')
        member_context = await browser.new_context(viewport={'width':1280,'height':1000})
        member_page = await member_context.new_page()
        await login(member_page,member_a,'workspace')
        await member_page.get_by_role('heading',name=names[0],exact=True).wait_for()
        await member_page.get_by_text('Colaborador de teste A',exact=True).first.wait_for()
        await member_page.screenshot(path=str(ARTIFACTS/'workspace-desktop.png'))
        check(True,'Linked user signs in and sees their Workspace and identity')
        await member_page.set_viewport_size({'width':390,'height':844})
        await member_page.wait_for_function("new DOMMatrix(getComputedStyle(document.querySelector('.app-sidebar')).transform).m41 <= -249")
        await member_page.screenshot(path=str(ARTIFACTS/'workspace-mobile.png'))
        check(not await member_page.evaluate('document.documentElement.scrollWidth>window.innerWidth'), 'Workspace mobile layout has no page overflow')
        await member_page.goto(ORIGIN+'/master',wait_until='domcontentloaded')
        await member_page.wait_for_url('**/access-denied', timeout=30000)
        check(member_page.url.endswith('/access-denied'),'Regular user cannot enter Master by typing the private URL')
        await member_page.goto(ORIGIN+'/workspace',wait_until='domcontentloaded')
        await page.get_by_role('button',name='Administrar '+names[0],exact=True).click()
        await page.get_by_label('Status',exact=True).select_option('suspended')
        await page.get_by_role('button',name='Salvar alterações',exact=True).click()
        await page.get_by_role('dialog').wait_for(state='hidden')
        await member_page.reload(wait_until='domcontentloaded')
        await member_page.wait_for_url('**/access-denied', timeout=30000)
        check(member_page.url.endswith('/access-denied'),'Workspace suspension blocks real operational access on reload')
        check(user_request(member_a,'GET','workspaces').json()==[],'Suspension blocks Workspace reads directly in RLS')
        check(user_request(member_a,'GET','workspace_settings').json()==[],'Suspension blocks Workspace settings directly in RLS')
        check(user_request(member_a,'GET','workspace_members').json()==[],'Suspension blocks operational membership reads directly in RLS')
        check(len(user_request(member_b,'GET','workspaces').json())==1,'Suspending Workspace A does not affect Workspace B')
        admin('DELETE','/rest/v1/workspace_members?user_id=eq.'+member_a['id'])
        await member_page.goto(ORIGIN+'/workspace',wait_until='domcontentloaded')
        await member_page.wait_for_url('**/access-denied', timeout=30000)
        check(member_page.url.endswith('/access-denied'),'Unlinked user cannot access the operational Workspace')
        check(user_request(master,'GET','workspace_members',query='?user_id=eq.'+master['id']).json()==[],'Master remains outside all Workspace memberships')
        await member_page.get_by_role('button',name='Voltar para o login').click()
        await member_page.wait_for_url(ORIGIN+'/')
        check(True,'Session termination returns to login')
        check(not errors,'No Master runtime errors')
        await browser.close()

try:
    asyncio.run(main())
finally:
    for wid in workspaces:
        admin('DELETE','/rest/v1/workspaces?id=eq.'+wid)
    for user in users:
        admin('DELETE','/auth/v1/admin/users/'+user['id'])
    print('Temporary accounts and Workspaces removed.')
