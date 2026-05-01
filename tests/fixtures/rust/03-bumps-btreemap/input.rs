use anchor_lang::prelude::*;

pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
    let vault_bump = ctx.bumps.get("vault").copied().unwrap();
    let treasury_bump = *ctx.bumps.get("treasury").unwrap();
    let authority_bump = ctx.bumps["authority"];
    msg!("Bumps: {} {} {}", vault_bump, treasury_bump, authority_bump);
    Ok(())
}
