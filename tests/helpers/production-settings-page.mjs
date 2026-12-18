export async function openProductionSettings(page,tab='Voice generation'){
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Settings',exact:true}).click();
  await page.getByRole('button',{name:'Production',exact:true}).click();
  await page.getByRole('tab',{name:tab,exact:true}).click();
}
