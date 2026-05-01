const tx = await program.methods
  .initialize(amount)
  .accountsPartial({
    user: wallet.publicKey,
    vault: vaultPda,
    systemProgram: anchor.web3.SystemProgram.programId,
    tokenProgram: TOKEN_PROGRAM_ID,
    rent: anchor.web3.SYSVAR_RENT_PUBKEY,
  })
  .rpc();
