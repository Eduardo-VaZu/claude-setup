// Port: does the database answer? An abstract class, because an interface is no injection token.
export abstract class DatabaseCheck {
  abstract isUp(): Promise<boolean>;
}
