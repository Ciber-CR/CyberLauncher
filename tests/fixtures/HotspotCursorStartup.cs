using System;
using System.Threading;

// Transport fixture only: no cursor APIs and no desktop/security changes.
internal static class HotspotCursorStartup
{
    public static void Main()
    {
        Thread.Sleep(650);
        string request;
        while ((request = Console.ReadLine()) != null)
            Console.WriteLine(request == "fullscreen" ? "100 100 0" : "100 100 -");
    }
}
