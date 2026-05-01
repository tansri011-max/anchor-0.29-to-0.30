use anchor_lang::prelude::*;

pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
    let vault_bump = ctx.bumps.vault;
    let treasury_bump = ctx.bumps.treasury;
    let authority_bump = ctx.bumps.authority;
    msg!("Bumps: {} {} {}", vault_bump, treasury_bump, authority_bump);
    Ok(())
}
