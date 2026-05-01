import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { MyProgram } from "../target/types/my_program";

const provider = anchor.AnchorProvider.env();
const programId = new anchor.web3.PublicKey("...");
const program = new Program<MyProgram>(IDL, programId, provider);
const program2 = new Program(IDL, programId, provider);
